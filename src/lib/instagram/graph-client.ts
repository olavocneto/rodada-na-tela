export const DEFAULT_INSTAGRAM_GRAPH_API_BASE =
  "https://graph.facebook.com/v22.0";

export interface InstagramGraphClientOptions {
  igUserId: string;
  accessToken: string;
  apiBaseUrl?: string;
  fetchImpl?: typeof fetch;
  sleepImpl?: (ms: number) => Promise<void>;
  pollIntervalMs?: number;
  pollTimeoutMs?: number;
}

export interface InstagramPublishMediaResult {
  containerId: string;
  mediaId: string;
  requestsUsed: number;
}

export interface InstagramGraphPublisher {
  publishFeedPost(params: {
    imageUrls: string[];
    caption: string;
  }): Promise<InstagramPublishMediaResult>;
  publishStory(params: {
    imageUrl: string;
  }): Promise<InstagramPublishMediaResult>;
}

interface GraphErrorPayload {
  error?: {
    message?: string;
    type?: string;
    code?: number;
    error_subcode?: number;
    error_user_msg?: string;
  };
}

interface GraphCreateContainerPayload extends GraphErrorPayload {
  id?: string;
}

interface GraphContainerStatusPayload extends GraphErrorPayload {
  status_code?: "EXPIRED" | "ERROR" | "FINISHED" | "IN_PROGRESS" | "PUBLISHED";
  status?: string;
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function sanitizeMessage(message: string, accessToken: string): string {
  if (!accessToken) return message;
  return message.split(accessToken).join("[REDACTED]");
}

function extractGraphError(
  payload: GraphErrorPayload | null,
  status: number,
  fallbackText: string
): string {
  if (payload?.error) {
    const parts = [payload.error.message, payload.error.error_user_msg].filter(
      Boolean
    );
    const codeSuffix =
      payload.error.code !== undefined
        ? ` (code ${payload.error.code}${payload.error.error_subcode ? `/${payload.error.error_subcode}` : ""})`
        : "";
    return `Instagram Graph API HTTP ${status}: ${parts.join(" — ") || "erro desconhecido"}${codeSuffix}`;
  }
  return `Instagram Graph API HTTP ${status}: ${fallbackText.slice(0, 240) || "erro desconhecido"}`;
}

export function createInstagramGraphClient(
  options: InstagramGraphClientOptions
): InstagramGraphPublisher {
  const igUserId = options.igUserId.trim();
  const accessToken = options.accessToken.trim();
  const apiBaseUrl = (
    options.apiBaseUrl?.trim() || DEFAULT_INSTAGRAM_GRAPH_API_BASE
  ).replace(/\/+$/, "");
  const fetchImpl = options.fetchImpl ?? fetch;
  const sleepImpl = options.sleepImpl ?? defaultSleep;
  const pollIntervalMs = options.pollIntervalMs ?? 1500;
  const pollTimeoutMs = options.pollTimeoutMs ?? 30_000;

  if (!igUserId || !accessToken) {
    throw new Error(
      "INSTAGRAM_USER_ID e INSTAGRAM_ACCESS_TOKEN são obrigatórios."
    );
  }

  async function postForm<T extends GraphErrorPayload>(
    endpointPath: string,
    fields: Record<string, string>
  ): Promise<T> {
    const body = new URLSearchParams({
      ...fields,
      access_token: accessToken,
    });

    const url = `${apiBaseUrl}/${endpointPath.replace(/^\/+/, "")}`;
    const response = await fetchImpl(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: body.toString(),
    });

    const rawText = await response.text();
    let payload: T | null = null;
    try {
      payload = JSON.parse(rawText) as T;
    } catch {
      payload = null;
    }

    if (!response.ok || payload?.error) {
      throw new Error(
        sanitizeMessage(
          extractGraphError(payload, response.status, rawText),
          accessToken
        )
      );
    }

    if (!payload) {
      throw new Error(
        `Instagram Graph API retornou resposta inválida em ${endpointPath}.`
      );
    }

    return payload;
  }

  async function getJson<T extends GraphErrorPayload>(
    endpointPath: string,
    query: Record<string, string>
  ): Promise<T> {
    const params = new URLSearchParams({
      ...query,
      access_token: accessToken,
    });

    const url = `${apiBaseUrl}/${endpointPath.replace(/^\/+/, "")}?${params.toString()}`;
    const response = await fetchImpl(url, {
      method: "GET",
    });

    const rawText = await response.text();
    let payload: T | null = null;
    try {
      payload = JSON.parse(rawText) as T;
    } catch {
      payload = null;
    }

    if (!response.ok || payload?.error) {
      throw new Error(
        sanitizeMessage(
          extractGraphError(payload, response.status, rawText),
          accessToken
        )
      );
    }

    if (!payload) {
      throw new Error(
        `Instagram Graph API retornou resposta inválida em ${endpointPath}.`
      );
    }

    return payload;
  }

  async function waitForContainerReady(containerId: string): Promise<number> {
    const deadline = Date.now() + pollTimeoutMs;
    let pollRequests = 0;

    while (true) {
      pollRequests += 1;
      const statusPayload = await getJson<GraphContainerStatusPayload>(
        containerId,
        { fields: "status_code,status" }
      );

      const code = statusPayload.status_code;
      if (code === "FINISHED" || code === "PUBLISHED") {
        return pollRequests;
      }

      if (code === "ERROR" || code === "EXPIRED") {
        throw new Error(
          `Container ${containerId} falhou no processamento da Meta (${code}${statusPayload.status ? `: ${statusPayload.status}` : ""}).`
        );
      }

      if (Date.now() >= deadline) {
        throw new Error(
          `Timeout aguardando processamento do container ${containerId} (último status: ${code ?? "desconhecido"}).`
        );
      }

      await sleepImpl(pollIntervalMs);
    }
  }

  async function publishContainer(containerId: string): Promise<string> {
    const published = await postForm<GraphCreateContainerPayload>(
      `${igUserId}/media_publish`,
      { creation_id: containerId }
    );
    if (!published.id) {
      throw new Error(
        `Instagram Graph API não retornou media_id ao publicar container ${containerId}.`
      );
    }
    return published.id;
  }

  return {
    async publishFeedPost({ imageUrls, caption }) {
      if (imageUrls.length === 0) {
        throw new Error("Nenhuma imagem fornecida para publicação no Feed.");
      }

      let requestsUsed = 0;

      if (imageUrls.length === 1) {
        requestsUsed += 1;
        const created = await postForm<GraphCreateContainerPayload>(
          `${igUserId}/media`,
          {
            image_url: imageUrls[0],
            caption,
          }
        );
        if (!created.id) {
          throw new Error(
            "Instagram Graph API não retornou container id para post de imagem única."
          );
        }

        requestsUsed += await waitForContainerReady(created.id);
        requestsUsed += 1;
        const mediaId = await publishContainer(created.id);

        return {
          containerId: created.id,
          mediaId,
          requestsUsed,
        };
      }

      // Carousel (2..10 slides)
      const childIds: string[] = [];
      for (const imageUrl of imageUrls) {
        requestsUsed += 1;
        const child = await postForm<GraphCreateContainerPayload>(
          `${igUserId}/media`,
          {
            image_url: imageUrl,
            is_carousel_item: "true",
          }
        );
        if (!child.id) {
          throw new Error(
            "Instagram Graph API não retornou container id para item do carrossel."
          );
        }
        requestsUsed += await waitForContainerReady(child.id);
        childIds.push(child.id);
      }

      requestsUsed += 1;
      const parent = await postForm<GraphCreateContainerPayload>(
        `${igUserId}/media`,
        {
          media_type: "CAROUSEL",
          children: childIds.join(","),
          caption,
        }
      );
      if (!parent.id) {
        throw new Error(
          "Instagram Graph API não retornou container id para o carrossel."
        );
      }

      requestsUsed += await waitForContainerReady(parent.id);
      requestsUsed += 1;
      const mediaId = await publishContainer(parent.id);

      return {
        containerId: parent.id,
        mediaId,
        requestsUsed,
      };
    },

    async publishStory({ imageUrl }) {
      let requestsUsed = 1;
      const created = await postForm<GraphCreateContainerPayload>(
        `${igUserId}/media`,
        {
          media_type: "STORIES",
          image_url: imageUrl,
        }
      );

      if (!created.id) {
        throw new Error(
          "Instagram Graph API não retornou container id para o Story."
        );
      }

      requestsUsed += await waitForContainerReady(created.id);
      requestsUsed += 1;
      const mediaId = await publishContainer(created.id);

      return {
        containerId: created.id,
        mediaId,
        requestsUsed,
      };
    },
  };
}
