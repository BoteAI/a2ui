export interface OpenuiActionEvent {
  type?: string;
  params?: Record<string, unknown>;
  humanFriendlyMessage?: string;
  formState?: Record<string, unknown>;
}

async function copyText(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // 继续走页面内降级
    }
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

function httpUrl(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }
  try {
    const protocol = new URL(value.trim()).protocol;
    return protocol === "http:" || protocol === "https:" ? value.trim() : null;
  } catch {
    return null;
  }
}

/**
 * 把 Renderer 的动作收成下一轮要提交的字符串。
 * 打开链接和复制不发起下一轮对话。
 */
export function mapAction(
  event: OpenuiActionEvent,
  notify: (message: string) => void,
): { content: string } | null {
  if (event.type === "continue_conversation") {
    const message = typeof event.humanFriendlyMessage === "string" ? event.humanFriendlyMessage : "";
    const formState = event.formState && Object.keys(event.formState).length > 0
      ? JSON.stringify(event.formState)
      : "";
    const content = formState ? `${message}\n${formState}` : message;
    return { content };
  }
  if (event.type === "open_url") {
    const url = httpUrl(event.params?.url);
    if (url) {
      window.open(url, "_blank", "noopener,noreferrer");
    }
    return null;
  }
  if (event.type === "CopyToClipboard") {
    const text = event.params?.text;
    if (typeof text === "string") {
      copyText(text).then((ok) => {
        if (!ok) {
          notify("无法写入剪贴板");
        }
      });
    }
    return null;
  }
  return null;
}
