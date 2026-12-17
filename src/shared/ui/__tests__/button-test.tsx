import { fireEvent, render, screen } from "@testing-library/react-native";

import { Button } from "../button";
import { IconButton } from "../icon-button";

describe("Button", () => {
  it("calls onPress and exposes its label as a button", async () => {
    const onPress = jest.fn();
    await render(<Button label="Continue" onPress={onPress} />);

    await fireEvent.press(screen.getByRole("button", { name: "Continue" }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("ignores presses and reports disabled when disabled", async () => {
    const onPress = jest.fn();
    await render(<Button label="Continue" onPress={onPress} disabled />);

    const button = screen.getByRole("button", { name: "Continue" });
    await fireEvent.press(button);

    expect(onPress).not.toHaveBeenCalled();
    expect(button).toBeDisabled();
  });

  // Figma Button 394:1440 Disabled: #77A6AC fill with #CDD5D5 text.
  it("uses the disabled fill and text colors when disabled", async () => {
    await render(<Button label="Continue" disabled />);

    const { className } = screen.getByRole("button", { name: "Continue" }).props as {
      className: string;
    };
    expect(className.split(" ")).toContain("bg-primary-disabled");
    expect(screen.getByText("Continue").props.className).toContain("text-on-primary-disabled");
  });

  it("shows a spinner, reports busy and blocks presses while loading", async () => {
    const onPress = jest.fn();
    await render(<Button label="Save change" onPress={onPress} loading />);

    const button = screen.getByRole("button", { name: "Save change" });
    await fireEvent.press(button);

    expect(onPress).not.toHaveBeenCalled();
    expect(button).toBeBusy();
    expect(screen.getByTestId("button-spinner")).toBeOnTheScreen();
  });

  it("renders the leading icon", async () => {
    await render(<Button label="Upload photo" leadingIcon="scan" />);

    // Icons are decorative, so they're hidden from accessibility queries by default.
    expect(screen.getByTestId("icon-scan", { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it.each(["primary", "secondary", "ghost", "danger"] as const)(
    "renders the %s variant",
    async (variant) => {
      await render(<Button label="Continue" variant={variant} />);

      expect(screen.getByText("Continue")).toBeOnTheScreen();
    },
  );
});

describe("IconButton", () => {
  it("is labelled for screen readers and calls onPress", async () => {
    const onPress = jest.fn();
    await render(<IconButton icon="menu" accessibilityLabel="Open menu" onPress={onPress} />);

    await fireEvent.press(screen.getByRole("button", { name: "Open menu" }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("does not respond when disabled", async () => {
    const onPress = jest.fn();
    await render(<IconButton icon="close" accessibilityLabel="Close" onPress={onPress} disabled />);

    await fireEvent.press(screen.getByRole("button", { name: "Close" }));

    expect(onPress).not.toHaveBeenCalled();
  });
});
