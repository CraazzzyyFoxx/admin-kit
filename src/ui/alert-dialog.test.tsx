// @vitest-environment happy-dom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle
} from "./alert-dialog.js";

const open = (action: React.ReactNode) =>
  render(
    <AlertDialog open>
      <AlertDialogContent>
        <AlertDialogTitle>Title</AlertDialogTitle>
        <AlertDialogDescription>Description</AlertDialogDescription>
        {action}
      </AlertDialogContent>
    </AlertDialog>
  );

it("AlertDialogContent with asChild takes its one child as the box", () => {
  render(
    <AlertDialog open>
      <AlertDialogContent asChild>
        <section>
          <AlertDialogTitle>Title</AlertDialogTitle>
          <AlertDialogDescription>Description</AlertDialogDescription>
        </section>
      </AlertDialogContent>
    </AlertDialog>
  );
  expect(screen.getByRole("alertdialog").tagName).toBe("SECTION");
});

describe("AlertDialogAction", () => {
  it("a loading action is busy, disabled and shows a spinner first", () => {
    open(<AlertDialogAction loading>Delete</AlertDialogAction>);
    const action = screen.getByRole("button", { name: "Delete" });
    expect(action).toBeDisabled();
    expect(action).toHaveAttribute("aria-busy", "true");
    expect(action.firstElementChild).toHaveAttribute("data-icon", "inline-start");
  });

  it("with asChild it renders its one child as it is", () => {
    open(
      <AlertDialogAction asChild>
        <a href="#next">Go</a>
      </AlertDialogAction>
    );
    expect(screen.getByRole("link", { name: "Go" })).toHaveAttribute("href", "#next");
  });
});
