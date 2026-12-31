import { fireEvent, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";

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

describe("SelectableCard look", () => {
  const classesOf = (name: string | RegExp) =>
    (screen.getByRole("radio", { name }).props as { className: string }).className.split(" ");

  // Figma Selectable Cards 660:1459 and the onboarding frames.
  it("uses the card fill and outline, and the selected ones when selected", async () => {
    const { rerender } = await render(<SelectableCard title="Sedentary" selected={false} />);
    expect(classesOf("Sedentary")).toEqual(expect.arrayContaining(["bg-card", "border-line"]));

    await rerender(<SelectableCard title="Sedentary" selected />);
    expect(classesOf("Sedentary")).toEqual(
      expect.arrayContaining(["bg-selected", "border-selected-line"]),
    );
    expect(classesOf("Sedentary")).not.toContain("bg-card");
  });

  it("is at least 108 tall by default and 48 tall when compact", async () => {
    const { rerender } = await render(<SelectableCard title="Sedentary" selected={false} />);
    expect(classesOf("Sedentary")).toContain("min-h-[108px]");

    await rerender(<SelectableCard title="Female" size="compact" selected={false} />);
    expect(classesOf("Female")).toContain("min-h-input");
  });

  // Figma 1036:2965, the sex options in Personal information.
  it("is 44 tall with button text as a control, and only the fill shows the selection", async () => {
    const { rerender } = await render(
      <SelectableCard title="Female" size="control" selected={false} />,
    );
    expect(classesOf("Female")).toEqual(
      expect.arrayContaining(["min-h-control", "bg-card", "border-line"]),
    );
    expect(screen.getByText("Female").props.className).toContain("text-button");
    expect(screen.getByText("Female").props.className).toContain("text-content-body");

    await rerender(<SelectableCard title="Female" size="control" selected />);
    expect(classesOf("Female")).toEqual(expect.arrayContaining(["bg-selected", "border-line"]));
    expect(classesOf("Female")).not.toContain("border-selected-line");
  });

  // Figma 2039:5715, Edit goal: a closed activity level and a weight goal.
  it("is a 48 tall row with the title on the left, or a 72 tall tile with a centered one", async () => {
    const { rerender } = await render(
      <SelectableCard title="Sedentary" size="row" selected={false} />,
    );
    expect(classesOf("Sedentary")).toEqual(expect.arrayContaining(["min-h-input", "p-3"]));
    expect(screen.getByText("Sedentary").props.className).toContain("text-h4");
    expect(screen.getByText("Sedentary").props.className).not.toContain("text-center");

    await rerender(<SelectableCard title="Gain Weight" size="tile" selected />);
    expect(classesOf("Gain Weight")).toEqual(
      expect.arrayContaining(["min-h-[72px]", "bg-selected", "border-selected-line"]),
    );
    expect(screen.getByText("Gain Weight").props.className).toContain("text-h4");
    expect(screen.getByText("Gain Weight").props.className).toContain("text-content-secondary");
    expect(screen.getByText("Gain Weight").props.className).toContain("text-center");
  });

  it("shows the title as H4 and the description as body text on full-width cards", async () => {
    await render(
      <SelectableCard title="Lose Weight" description="Reduce your weight." selected={false} />,
    );

    expect(screen.getByText("Lose Weight").props.className).toContain("text-h4");
    expect(screen.getByText("Reduce your weight.").props.className).toContain("text-body");
    expect(screen.getByText("Reduce your weight.").props.className).toContain("text-content-body");
  });
});

describe("SelectableCard media position", () => {
  const labels = () =>
    screen.getAllByText(/^(Picture|Highly active)$/).map((node) => node.props.children);

  it("shows the media right of the text by default", async () => {
    await render(
      <SelectableCard title="Highly active" selected={false} media={<Text>Picture</Text>} />,
    );
    expect(labels()).toEqual(["Highly active", "Picture"]);
  });

  it("shows the media left of the text with mediaPosition start", async () => {
    await render(
      <SelectableCard
        title="Highly active"
        selected={false}
        media={<Text>Picture</Text>}
        mediaPosition="start"
      />,
    );
    expect(labels()).toEqual(["Picture", "Highly active"]);
    expect(screen.getByRole("radio", { name: "Highly active" })).toBeOnTheScreen();
  });
});

describe("SelectableCard with media on the left", () => {
  const classesOf = (name: string) =>
    (screen.getByRole("radio", { name }).props as { className: string }).className.split(" ");

  // Figma 610:2522: 12 left padding and 11 to the text next to the 62-wide illustration.
  it("uses the option card padding only when there is media on the left", async () => {
    const { rerender } = await render(
      <SelectableCard
        title="Sedentary"
        selected={false}
        media={<Text>Picture</Text>}
        mediaPosition="start"
      />,
    );
    expect(classesOf("Sedentary")).toEqual(
      expect.arrayContaining(["pl-3", "pr-4", "py-3", "gap-[11px]", "min-h-[108px]"]),
    );

    await rerender(<SelectableCard title="Sedentary" selected={false} mediaPosition="start" />);
    expect(classesOf("Sedentary")).toEqual(expect.arrayContaining(["p-4", "gap-3"]));
    expect(classesOf("Sedentary")).not.toContain("pl-3");
  });
});

describe("PageIndicator", () => {
  it("announces the current step and renders one dot per step", async () => {
    await render(<PageIndicator count={4} index={1} />);

    expect(screen.getByLabelText("Step 2 of 4")).toBeOnTheScreen();
    expect(screen.getAllByTestId("page-indicator-dot")).toHaveLength(3);
    expect(screen.getAllByTestId("page-indicator-active")).toHaveLength(1);
  });

  it("colors the current step and the other steps like Figma", async () => {
    await render(<PageIndicator count={4} index={2} />);

    expect(screen.getByTestId("page-indicator-active").props.className).toContain(
      "bg-indicator-active",
    );
    for (const dot of screen.getAllByTestId("page-indicator-dot")) {
      expect(dot.props.className).toContain("bg-indicator-inactive");
    }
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
