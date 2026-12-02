import { fireEvent, render, screen } from "@testing-library/react-native";

import { AppHeader } from "../app-header";

describe("AppHeader", () => {
  it("menu variant shows the logo and opens the menu", async () => {
    const onMenuPress = jest.fn();
    await render(<AppHeader variant="menu" onMenuPress={onMenuPress} />);

    expect(screen.getByLabelText("Foodlog")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Open menu" }));

    expect(onMenuPress).toHaveBeenCalledTimes(1);
  });

  it("back variant shows back, and close only when it has a handler", async () => {
    const onBackPress = jest.fn();
    const onClosePress = jest.fn();
    const { rerender } = await render(<AppHeader variant="back" onBackPress={onBackPress} />);

    expect(screen.queryByRole("button", { name: "Close" })).not.toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Back" }));
    expect(onBackPress).toHaveBeenCalledTimes(1);

    await rerender(
      <AppHeader variant="back" onBackPress={onBackPress} onClosePress={onClosePress} />,
    );
    await fireEvent.press(screen.getByRole("button", { name: "Close" }));

    expect(onClosePress).toHaveBeenCalledTimes(1);
  });
});
