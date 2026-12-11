/**
 * Server-side client for the IDfier business API (Login with IDfier).
 * See idfier_api/docs/02-business-authentication-api.md.
 *
 * The API reads JSON bodies only. (This client used to send form-encoded
 * bodies: the server then saw no referenceId, answered 400 on every result
 * check, and the demo waited forever even after the user approved.)
 */

export interface IdfierConfig {
  clientId: string;
  clientSecret: string;
  /** e.g. https://api.idfier.com/api/v3 */
  baseUrl: string;
}

export interface CreateLoginRequestParams {
  /**
   * photoMatch: a JPEG or PNG of the customer, base64 (a data: URL is fine),
   * at most 3 MB. IDfier compares it with their ID document photo when they
   * approve. Needs the photoMatch scope on the business client.
   */
  photo?: string;
  /**
   * The scopes this session asks for, a subset of the client's. Without it,
   * all of them. ["photoMatch"] with a photo is a photo check on its own:
   * the user is asked only about the photo and nothing else is shared.
   */
  scopes?: string[];
  /**
   * "ongoing": ask the customer to let this business read their data again
   * later with their id (GET /business/users/:id), so it doesn't have to
   * store the data. See idfier_api/docs/10-ongoing-access.md.
   */
  access?: "once" | "ongoing";
}

export interface LoginSession {
  referenceId: string;
  qrReferenceSecret: string;
  createdAt: string;
}

export type SessionStatus = "pending" | "started" | "approved" | "denied" | "error";

/**
 * The customer's data: always `id`, plus the fields in the client's scopes.
 * Face checks (see docs/05-data-fields-reference.md#face-checks):
 *   photoMatch / photoMatchScore                      (scope photoMatch, with a photo)
 *   profilePicture / profilePictureMatch / ...Score   (scope profilePicture)
 * A check is left out when it isn't possible (e.g. BankID, no profile picture).
 */
export interface IdfierUser {
  id: string;
  photoMatch?: boolean;
  photoMatchScore?: number;
  profilePicture?: string;
  profilePictureMatch?: boolean;
  profilePictureMatchScore?: number;
  [field: string]: unknown;
}

export interface AuthResult {
  user: IdfierUser | null;
  session: {
    referenceId: string;
    status: SessionStatus;
    method: "idfier" | "eudi_wallet" | null;
    /** "ongoing" once approved: the customer agreed to ongoing access */
    access?: "once" | "ongoing";
    expiresAt: string;
    createdAt: string;
  };
}

/** A customer's current data, read again with their id (ongoing access). */
export interface UserRead {
  user: IdfierUser;
  access: { scopes: string[]; grantedAt: string };
}

/**
 * A verification link (idfier_api docs/08-verification-links.md). Its `url`
 * (https://www.idfier.com/v/<token>) is returned only when it is created.
 */
export interface VerificationLink {
  id: string;
  url: string;
  expiresAt: string;
}

export type LinkStatus = "sent" | "opened" | "approved" | "denied" | "cancelled" | "expired";

export interface LinkResult {
  id: string;
  status: LinkStatus;
  /** How the customer answered; "document": scanned their ID document, without the app */
  method: "idfier" | "eudi_wallet" | "document" | null;
  result: IdfierUser | null;
}

/** An error answer from the IDfier API, with its message and HTTP status. */
export class IdfierApiError extends Error {
  constructor(
    message: string,
    public httpStatus: number,
    /** e.g. "consent_required": the customer removed access, or it lapsed */
    public code?: string,
  ) {
    super(message);
  }
}

export class IdfierService {
  constructor(private config: IdfierConfig) {}

  private post<T>(path: string, body: unknown): Promise<T> {
    return this.request<T>("POST", path, body);
  }

  private async request<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
    const { baseUrl, clientId, clientSecret } = this.config;
    if (!baseUrl || !clientId || !clientSecret) {
      throw new IdfierApiError("IDfier configuration is incomplete. Check the environment variables.", 500);
    }
    const response = await fetch(`${baseUrl.replace(/\/+$/, "")}${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        clientid: clientId,
        clientsecret: clientSecret,
      },
      ...(method === "POST" && { body: JSON.stringify(body ?? {}) }),
      cache: "no-store",
    });

    let json: { status?: number; data?: T & { error?: string; code?: string } } | null = null;
    try {
      json = await response.json();
    } catch {
      /* not JSON */
    }
    if (!response.ok || json?.status !== 100 || !json.data) {
      throw new IdfierApiError(
        json?.data?.error || `IDfier API ${path} failed (HTTP ${response.status})`,
        response.status,
        json?.data?.code,
      );
    }
    return json.data;
  }

  createLoginRequest(params: CreateLoginRequestParams = {}): Promise<LoginSession> {
    return this.post<LoginSession>("/business/auth/request", {
      ...(params.photo && { photo: params.photo }),
      ...(params.scopes && { scopes: params.scopes }),
      ...(params.access && { access: params.access }),
    });
  }

  /** Ongoing access: the customer's current data, by the id from login. */
  getUser(id: string): Promise<UserRead> {
    return this.request<UserRead>("GET", `/business/users/${encodeURIComponent(id)}`);
  }

  /**
   * A verification link for someone without the IDfier app: on an iPhone its
   * address opens the IDfier App Clip, where they scan their ID document or
   * sign in with their IDfier account. Uses one verification credit.
   *
   * By default the demo's scopes without profilePicture: the clip offers
   * signing in only for links without a face check, and App Review tries the
   * clip with the review account. `scopes` asks for something else, such as
   * an age check alone.
   */
  createLink(scopes?: string[]): Promise<VerificationLink> {
    return this.post<VerificationLink>("/business/links", {
      expiresInDays: 1,
      sendEmail: false,
      createdBy: "IDfier business demo",
      scopes: scopes ?? ["fullname", "email", "country", "handle", "personalNo", "dateOfBirth"],
    });
  }

  getLink(id: string): Promise<LinkResult> {
    return this.request<LinkResult>("GET", `/business/links/${encodeURIComponent(id)}`);
  }

  getResult(referenceId: string): Promise<AuthResult> {
    return this.post<AuthResult>("/business/auth/result", { referenceId });
  }
}

export function idfierFromEnv(): IdfierService {
  return new IdfierService({
    clientId: process.env.IDFIER_CLIENT_ID ?? "",
    clientSecret: process.env.IDFIER_CLIENT_SECRET ?? "",
    baseUrl: process.env.IDFIER_API_BASE_URL ?? "",
  });
}
