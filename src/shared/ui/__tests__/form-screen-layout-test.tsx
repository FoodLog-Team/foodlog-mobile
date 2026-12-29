import { render, screen } from "@testing-library/react-native";
import { Text } from "react-native";

import { FormScreenLayout } from "../form-screen-layout";

describe("FormScreenLayout", () => {
  it("shows the logo by default and leaves it out on edit screens", async () => {
    const { rerender } = await render(
      <FormScreenLayout title="Welcome back" onBackPress={() => {}}>
        <Text>Form</Text>
      </FormScreenLayout>,
    );
    expect(screen.getByText("Foodlog")).toBeOnTheScreen();

    await rerender(
      <FormScreenLayout title="Personal information" showLogo={false} onBackPress={() => {}}>
        <Text>Form</Text>
      </FormScreenLayout>,
    );

    expect(screen.queryByText("Foodlog")).not.toBeOnTheScreen();
    // 24 below the back arrow (Figma 1036:2950).
    const title = screen.getByRole("header", { name: "Personal information" });
    expect((title.props.className as string).split(" ")).toContain("mt-6");
  });
});
