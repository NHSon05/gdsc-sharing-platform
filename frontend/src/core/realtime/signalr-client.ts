import {
  AbortError,
  HttpClient,
  HttpError,
  HttpResponse,
  TimeoutError,
  type HttpRequest,
} from "@microsoft/signalr";
import { httpClient } from "@/core/http/http-client";
import { ApiError } from "@/core/http/api-error";
import { useSessionStore } from "@/core/session/session.store";

/** All negotiate/send/poll requests share the BFF's existing single-flight refresh path. */
export class BffSignalRHttpClient extends HttpClient {
  constructor(
    private readonly userId: string,
    private readonly revision: number
  ) {
    super();
  }
  async send(request: HttpRequest): Promise<HttpResponse> {
    const current = useSessionStore.getState();
    if (
      current.user?.id !== this.userId ||
      current.revision !== this.revision ||
      request.abortSignal?.aborted
    )
      throw new AbortError();
    const url = new URL(request.url ?? "", window.location.origin);
    if (
      url.origin !== window.location.origin ||
      !/^\/api\/realtime(?:\/negotiate)?$/.test(url.pathname)
    )
      throw new Error("Invalid realtime URL");
    const controller = new AbortController();
    if (request.abortSignal)
      request.abortSignal.onabort = () => controller.abort();
    try {
      const response = await httpClient.request<string>({
        url: url.pathname + url.search,
        method: request.method,
        data: request.content,
        headers: request.headers,
        responseType: "text",
        transformResponse: [(data) => data],
        timeout: request.timeout ?? 110000,
        signal: controller.signal,
      });
      return new HttpResponse(
        response.status,
        response.statusText,
        response.data
      );
    } catch (error) {
      if (controller.signal.aborted) throw new AbortError();
      if (error instanceof ApiError && error.status)
        throw new HttpError("Realtime request failed", error.status);
      if (error instanceof ApiError && error.title === "ECONNABORTED")
        throw new TimeoutError();
      throw new Error("Realtime request failed");
    } finally {
      if (request.abortSignal) request.abortSignal.onabort = null;
    }
  }
}
