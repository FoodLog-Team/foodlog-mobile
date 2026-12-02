import { fireEvent, render, screen } from "@testing-library/react-native";

import { DrawerItem } from "../drawer-item";
import { PageIndicator } from "../page-indicator";
import { SelectableCard } from "../selectable-card";

describe("SelectableCard", () => {
  it("is a radio option that reports whether it is selected", async () => {
    const { rerender } = await render(
      <SelectableCard title="Medium" description="21–25 cm" selected={false} />,
    );
    expect(screen.getByRole("radio", { name: "Medium, 21–25 cm" })).not.toBeChecked();

    await rerender(<SelectableCard title="Medium" description="21–25 cm" selected />);

    expect(screen.getByRole("radio", { name: "Medium, 21–25 cm" })).toBeChecked();
  });

  it("calls onPress unless disabled", async () => {
    const onPress = jest.fn();
    const { rerender } = await render(
      <SelectableCard title="Small" selected={false} onPress={onPress} />,
    );

    await fireEvent.press(screen.getByRole("radio", { name: "Small" }));
    expect(onPress).toHaveBeenCalledTimes(1);

    await rerender(<SelectableCard title="Small" selected={false} onPress={onPress} disabled />);
    await fireEvent.press(screen.getByRole("radio", { name: "Small" }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe("PageIndicator", () => {
  it("announces the current step and renders one dot per step", async () => {
    await render(<PageIndicator count={4} index={1} />);

    expect(screen.getByLabelText("Step 2 of 4")).toBeOnTheScreen();
    expect(screen.getAllByTestId("page-indicator-dot")).toHaveLength(3);
    expect(screen.getAllByTestId("page-indicator-active")).toHaveLength(1);
  });
});

describe("DrawerItem", () => {
  it("marks the active item as selected and handles presses", async () => {
    const onPress = jest.fn();
    await render(<DrawerItem label="Food Diary" icon="diary" active onPress={onPress} />);

    const item = screen.getByRole("button", { name: "Food Diary" });
    await fireEvent.press(item);

    expect(item).toBeSelected();
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
