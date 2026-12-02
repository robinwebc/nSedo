import { Capacitor, registerPlugin } from "@capacitor/core";

type NativeAudio = {
  setSpeaker(options: { on: boolean }): Promise<void>;
  notify(options: { title: string; body: string }): Promise<void>;
  requestPermissions(options?: { permissions?: string[] }): Promise<unknown>;
};

const plugin = registerPlugin<NativeAudio>("NsedoAudio");
const screenPlugin = registerPlugin<{ prepare(): Promise<void>; stop(): Promise<void> }>("NsedoScreen");

export function isNative() {
  return Capacitor.isNativePlatform();
}

export async function prepareNativeCall() {
  if (!isNative()) return;
  try {
    await plugin.requestPermissions({ permissions: ["camera", "microphone", "notifications"] });
  } catch {
    /* The WebView still prompts on getUserMedia when the manifest allows it. */
  }
}

export async function setNativeSpeaker(on: boolean) {
  if (!isNative()) return false;
  await plugin.setSpeaker({ on });
  return true;
}

export async function prepareScreenShare() {
  if (!isNative()) return;
  try {
    await screenPlugin.prepare();
  } catch {
    /* getDisplayMedia still asks the system for the capture. */
  }
}

export async function stopScreenShare() {
  if (!isNative()) return;
  try {
    await screenPlugin.stop();
  } catch {
    /* The capture track has already ended. */
  }
}

export async function nativeNotify(title: string, body: string) {
  if (!isNative()) return false;
  try {
    await plugin.notify({ title, body });
    return true;
  } catch {
    return false;
  }
}
