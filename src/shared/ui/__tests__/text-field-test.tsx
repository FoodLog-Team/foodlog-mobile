import { fireEvent, render, screen } from "@testing-library/react-native";
import { Platform } from "react-native";

import { TextField } from "../text-field";

describe("TextField", () => {
  it("labels the input and forwards text changes", async () => {
    const onChangeText = jest.fn();
    await render(<TextField label="Email" value="" onChangeText={onChangeText} />);

    await fireEvent.changeText(screen.getByLabelText("Email"), "user@example.com");

    expect(onChangeText).toHaveBeenCalledWith("user@example.com");
  });

  it("shows helper text, and the error instead of it when there is one", async () => {
    const { rerender } = await render(
      <TextField label="Password" value="" helperText="At least 8 characters." />,
    );
    expect(screen.getByText("At least 8 characters.")).toBeOnTheScreen();

    await rerender(
      <TextField
        label="Password"
        value=""
        helperText="At least 8 characters."
        error="Incorrect password."
      />,
    );

    expect(screen.getByText("Incorrect password.")).toBeOnTheScreen();
    expect(screen.queryByText("At least 8 characters.")).not.toBeOnTheScreen();
    expect(screen.getByLabelText("Password")).toHaveProp(
      "accessibilityHint",
      "Incorrect password.",
    );
  });

  it("toggles password visibility", async () => {
    await render(<TextField label="Password" value="Secret#123" secureTextEntry />);
    const input = screen.getByLabelText("Password");

    expect(input).toHaveProp("secureTextEntry", true);

    await fireEvent.press(screen.getByRole("button", { name: "Show password" }));
    expect(screen.getByLabelText("Password")).toHaveProp("secureTextEntry", false);

    await fireEvent.press(screen.getByRole("button", { name: "Hide password" }));
    expect(screen.getByLabelText("Password")).toHaveProp("secureTextEntry", true);
  });

  it("shows the unit suffix", async () => {
    await render(<TextField label="Weight" value="72" suffix="kg" />);

    expect(screen.getByText("kg")).toBeOnTheScreen();
  });

  it("is not editable when disabled", async () => {
    await render(<TextField label="Email" value="a@b.c" disabled />);

    expect(screen.getByLabelText("Email")).toHaveProp("editable", false);
  });

  it("calls focus and blur handlers", async () => {
    const onFocus = jest.fn();
    const onBlur = jest.fn();
    await render(<TextField label="Email" value="" onFocus={onFocus} onBlur={onBlur} />);
    const input = screen.getByLabelText("Email");

    await fireEvent(input, "focus");
    await fireEvent(input, "blur");

    expect(onFocus).toHaveBeenCalledTimes(1);
    expect(onBlur).toHaveBeenCalledTimes(1);
  });

  // Figma Input: Default and Focus share the #5D6060 outline, Filled is #171717, Error is red.
  describe("outline", () => {
    const outline = () =>
      (screen.getByTestId("text-field-container").props as { className: string }).className
        .split(" ")
        .filter((name) => name.startsWith("border-"));

    it("is the input outline when empty or focused", async () => {
      await render(<TextField label="Weight" value="" />);
      expect(outline()).toEqual(["border-line-input"]);

      await fireEvent(screen.getByLabelText("Weight"), "focus");
      expect(outline()).toEqual(["border-line-input"]);
    });

    it("is strong when filled and red with an error", async () => {
      const { rerender } = await render(<TextField label="Weight" value="72" />);
      expect(outline()).toEqual(["border-line-strong"]);

      await rerender(<TextField label="Weight" value="7" error="Too low." />);
      expect(outline()).toEqual(["border-danger"]);
    });

    it("is 48 tall", async () => {
      await render(<TextField label="Weight" value="" />);
      expect(
        (screen.getByTestId("text-field-container").props as { className: string }).className,
      ).toContain("min-h-input");
    });
  });

  describe("input text style", () => {
    const platformOS = Platform.OS;

    afterEach(() => {
      Platform.OS = platformOS;
    });

    // `text-body` sets a line height, which makes iOS clip g, y, p, q, j and @ while editing.
    it.each([
      ["ios", "text-body-input"],
      ["android", "text-body"],
    ] as const)("on %s uses %s", async (os, expected) => {
      Platform.OS = os;
      await render(<TextField label="Email" value="gypqj@" />);

      const { className } = screen.getByLabelText("Email").props as { className: string };
      const sizeClasses = className.split(" ").filter((name) => name.startsWith("text-body"));

      expect(sizeClasses).toEqual([expected]);
    });
  });
});
