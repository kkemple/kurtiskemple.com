/**
 * How the desktop stands when an address opens: which windows are showing,
 * their stacking and which one is in front. This is what the window manager
 * in src/desktop/app.js arrives at when it opens the address on a large
 * screen; the page is rendered in this state, and app.js starts from it.
 */
import { appFor, appIds, initialOrder, parentView, previewIds, sections, type AppId, type PreviewId } from "../../desktop/shared/desk";

export interface DeskState {
  code: string | undefined;
  app: AppId | undefined;
  /** The preview window the open app stands in for, hidden while it is open. */
  preview: PreviewId | undefined;
  /** Window ids, bottom first. */
  layers: string[];
  active: string;
}

export function deskState(code: string | undefined): DeskState {
  const app = code ? appFor(code) : undefined;
  if (app && !appIds.includes(app)) throw new Error(`No app opens ${code}`);
  const preview = app ? previewIds.find((p) => sections[p] === app) : undefined;
  const layers = app ? [...initialOrder.filter((id) => id !== "app-" + app), "app-" + app] : [...initialOrder];
  return { code, app, preview, layers, active: app ? "app-" + app : "hello" };
}

export const zIndex = (state: DeskState, id: string) => 2 + state.layers.indexOf(id);
export const hasBack = (code: string) => !!parentView[code.split(":")[0]];
