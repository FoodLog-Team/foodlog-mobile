import { fireEvent, render, screen } from "@testing-library/react-native";

import { EmptyView } from "../empty-view";
import { ErrorView } from "../error-view";
import { LoadingView } from "../loading-view";

describe("feedback views", () => {
  it("ErrorView shows the message and retries", async () => {
    const onRetry = jest.fn();
    await render(<ErrorView message="Can't reach the server." onRetry={onRetry} />);

    expect(screen.getByRole("header", { name: "Something went wrong" })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("EmptyView shows the action only when it has a handler", async () => {
    const onAction = jest.fn();
    const { rerender } = await render(
      <EmptyView title="No meals yet" actionLabel="Upload photo" />,
    );
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();

    await rerender(
      <EmptyView title="No meals yet" actionLabel="Upload photo" onAction={onAction} />,
    );
    await fireEvent.press(screen.getByRole("button", { name: "Upload photo" }));

    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it("LoadingView is announced as progress", async () => {
    await render(<LoadingView message="Analysing your meal…" />);

    expect(screen.getByLabelText("Analysing your meal…")).toBeOnTheScreen();
  });
});
