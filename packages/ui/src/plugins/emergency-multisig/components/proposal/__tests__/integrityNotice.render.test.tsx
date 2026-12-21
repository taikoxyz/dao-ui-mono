import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { IntegrityNotice } from "../integrityNotice";

vi.mock("@aragon/ods", () => ({
  AlertCard: ({ message, description }: { message: string; description: string }) => (
    <div role="alert">
      {message}. {description}
    </div>
  ),
  AlertInline: ({ message }: { message: string }) => <div role="status">{message}</div>,
}));

let container: HTMLDivElement;
let root: Root;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

test("warns a member whose key the proposal was not encrypted for that it cannot be decrypted", () => {
  act(() => root.render(<IntegrityNotice integrity={{ status: "undecryptable" }} />));

  expect(container.querySelector('[role="alert"]')?.textContent).toContain("Your account cannot decrypt this proposal");
});

test("asks a member who has not decrypted the proposal yet to wait for it", () => {
  act(() => root.render(<IntegrityNotice integrity={{ status: "loading" }} />));

  expect(container.querySelector('[role="alert"]')).toBeNull();
  expect(container.querySelector('[role="status"]')?.textContent).toContain("once your account has decrypted it");
});
