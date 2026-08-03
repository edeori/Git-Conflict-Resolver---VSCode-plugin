import * as vscode from "vscode";
import { ExtensionToWebviewMessage, WebviewToExtensionMessage } from "../../webview/src/state/messageProtocol";

/**
 * Typed wrapper around a single webview's message channel. Every inbound
 * message is structurally validated before being handed to a handler — the
 * webview never gets to hand the extension host a raw file path or Git
 * argument; only the shapes defined by the message protocol are accepted.
 */
export class WebviewMessageRouter {
  constructor(private readonly webview: vscode.Webview) {}

  post(message: ExtensionToWebviewMessage): void {
    void this.webview.postMessage(message);
  }

  onMessage(handler: (message: WebviewToExtensionMessage) => void): vscode.Disposable {
    return this.webview.onDidReceiveMessage((raw: unknown) => {
      const message = validateIncomingMessage(raw);
      if (message) {
        handler(message);
      }
    });
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function validateIncomingMessage(raw: unknown): WebviewToExtensionMessage | null {
  if (!isRecord(raw) || typeof raw.type !== "string") {
    return null;
  }

  switch (raw.type) {
    case "webview/ready":
      return { type: "webview/ready" };

    case "result/changed": {
      const payload = raw.payload;
      if (
        !isRecord(payload) ||
        typeof payload.fullText !== "string" ||
        !Array.isArray(payload.regionResolutions)
      ) {
        return null;
      }
      const regionResolutions = payload.regionResolutions.filter(
        (entry): entry is { regionId: string; resolution: string } =>
          isRecord(entry) && typeof entry.regionId === "string" && typeof entry.resolution === "string"
      );
      return {
        type: "result/changed",
        payload: { fullText: payload.fullText, regionResolutions: regionResolutions as never }
      };
    }

    case "transfer/apply": {
      const payload = raw.payload;
      if (!isRecord(payload) || typeof payload.regionId !== "string" || typeof payload.kind !== "string") {
        return null;
      }
      return { type: "transfer/apply", payload: payload as never };
    }

    case "command/apply":
      return { type: "command/apply" };
    case "command/mark-resolved":
      return { type: "command/mark-resolved" };
    case "command/reload":
      return { type: "command/reload" };

    default:
      return null;
  }
}
