import { fireEvent, render, screen } from "@testing-library/react-native";
import { Linking } from "react-native";

import { SUPPORT_EMAIL } from "@/shared/config/support";

import { DrawerMenu } from "../drawer-menu";

describe("DrawerMenu", () => {
  it("lists the three destinations and marks the active one", async () => {
    await render(<DrawerMenu activeRoute="diary" onNavigate={jest.fn()} onClose={jest.fn()} />);

    expect(screen.getByRole("button", { name: "Scan food" })).not.toBeSelected();
    expect(screen.getByRole("button", { name: "Food Diary" })).toBeSelected();
    expect(screen.getByRole("button", { name: "Profile" })).not.toBeSelected();
  });

  it("navigates and closes", async () => {
    const onNavigate = jest.fn();
    const onClose = jest.fn();
    await render(<DrawerMenu activeRoute="index" onNavigate={onNavigate} onClose={onClose} />);

    await fireEvent.press(screen.getByRole("button", { name: "Profile" }));
    await fireEvent.press(screen.getByRole("button", { name: "Close menu" }));

    expect(onNavigate).toHaveBeenCalledWith("profile");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("has no language switch (MVP is English only)", async () => {
    await render(<DrawerMenu activeRoute="index" onNavigate={jest.fn()} onClose={jest.fn()} />);

    expect(screen.queryByText("Language")).not.toBeOnTheScreen();
  });

  it("opens the support email", async () => {
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    await render(<DrawerMenu activeRoute="index" onNavigate={jest.fn()} onClose={jest.fn()} />);

    await fireEvent.press(screen.getByRole("link", { name: `Email support at ${SUPPORT_EMAIL}` }));

    expect(openURL).toHaveBeenCalledWith(`mailto:${SUPPORT_EMAIL}`);
    openURL.mockRestore();
  });

  it("shows the UI kit shortcut only when given a handler", async () => {
    const onOpenUiKit = jest.fn();
    const { rerender } = await render(
      <DrawerMenu activeRoute="index" onNavigate={jest.fn()} onClose={jest.fn()} />,
    );
    expect(screen.queryByRole("button", { name: "Open UI kit (dev)" })).not.toBeOnTheScreen();

    await rerender(
      <DrawerMenu
        activeRoute="index"
        onNavigate={jest.fn()}
        onClose={jest.fn()}
        onOpenUiKit={onOpenUiKit}
      />,
    );
    await fireEvent.press(screen.getByRole("button", { name: "Open UI kit (dev)" }));

    expect(onOpenUiKit).toHaveBeenCalledTimes(1);
  });
});
