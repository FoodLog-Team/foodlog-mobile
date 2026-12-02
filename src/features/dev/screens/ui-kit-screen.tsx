import { useRouter } from "expo-router";
import { useState, type ComponentType, type ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useThemeColors, type ThemeColorName } from "@/shared/theme/theme";
import { AppHeader } from "@/shared/ui/app-header";
import { AppText, type TextVariant } from "@/shared/ui/app-text";
import { Button, type ButtonVariant } from "@/shared/ui/button";
import { Divider } from "@/shared/ui/divider";
import { DrawerItem } from "@/shared/ui/drawer-item";
import { EmptyView } from "@/shared/ui/empty-view";
import { ErrorView } from "@/shared/ui/error-view";
import { Icon, iconNames } from "@/shared/ui/icon";
import { IconButton } from "@/shared/ui/icon-button";
import { LoadingView } from "@/shared/ui/loading-view";
import { Logo } from "@/shared/ui/logo";
import { PageIndicator } from "@/shared/ui/page-indicator";
import { SelectableCard } from "@/shared/ui/selectable-card";
import { TextField } from "@/shared/ui/text-field";

const textVariants: TextVariant[] = [
  "h1",
  "h2",
  "h3",
  "h4",
  "body",
  "bodySecondary",
  "small",
  "tab",
  "button",
];

const buttonVariants: ButtonVariant[] = ["primary", "secondary", "ghost", "danger"];

// Development-only session tools. In production builds Metro replaces `__DEV__` with `false`
// and drops this `require`, so the module is not in the bundle. Never import it statically.
const SessionDebugPanel: ComponentType | null = __DEV__
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports
    (require("@/features/auth/dev/session-debug-panel") as SessionDebugPanelModule)
      .SessionDebugPanel
  : null;

type SessionDebugPanelModule = typeof import("@/features/auth/dev/session-debug-panel");

/**
 * Developer-only gallery of every design-system component and state, for side-by-side
 * comparison with the Figma UI kit on a real device. Reachable only in dev builds.
 */
export function UiKitScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("Secret#123");
  const [plateSize, setPlateSize] = useState("Medium");
  const [step, setStep] = useState(0);
  const [activeMenu, setActiveMenu] = useState("Food Diary");

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <View className="px-screen pt-4">
        <AppHeader variant="back" onBackPress={() => router.back()} />
      </View>
      <ScrollView contentContainerClassName="gap-8 px-screen pb-10 pt-4">
        {SessionDebugPanel ? (
          <Section title="Session">
            <SessionDebugPanel />
          </Section>
        ) : null}

        <Section title="App header">
          <AppHeader variant="menu" onMenuPress={() => {}} />
          <AppHeader variant="back" onBackPress={() => {}} onClosePress={() => {}} />
        </Section>

        <Section title="Colors">
          <View className="flex-row flex-wrap gap-3">
            {(Object.keys(colors) as ThemeColorName[]).map((name) => (
              <View key={name} className="w-[30%] gap-1">
                <View
                  className="h-10 rounded-control border border-line"
                  style={{ backgroundColor: colors[name] }}
                />
                <AppText variant="small">{name}</AppText>
                <AppText variant="small" tone="contentSecondary">
                  {colors[name]}
                </AppText>
              </View>
            ))}
          </View>
        </Section>

        <Section title="Typography">
          {textVariants.map((variant) => (
            <AppText key={variant} variant={variant}>
              {variant}: Track your meal
            </AppText>
          ))}
        </Section>

        <Section title="Logo">
          <Logo />
          <Logo size="small" />
        </Section>

        <Section title="Buttons (press to see the pressed state)">
          {buttonVariants.map((variant) => (
            <View key={variant} className="gap-2">
              <AppText variant="small" tone="contentSecondary">
                {variant}
              </AppText>
              <Button variant={variant} label="Continue" leadingIcon="eye-closed" />
              <Button variant={variant} label="Continue" disabled />
              <Button variant={variant} label="Continue" loading />
            </View>
          ))}
          <View className="flex-row gap-3">
            <Button variant="secondary" label="Retake" className="flex-1" />
            <Button variant="secondary" label="Edit" className="flex-1" />
          </View>
          <View className="flex-row items-center gap-2">
            <IconButton icon="eye-closed" accessibilityLabel="Icon button" />
            <IconButton icon="eye-closed" accessibilityLabel="Icon button disabled" disabled />
          </View>
        </Section>

        <Section title="Inputs (tap to see the focus state)">
          <TextField
            label="Email"
            placeholder="Enter your email"
            leadingIcon="email"
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
          />
          <TextField label="Filled" value="example" onChangeText={() => {}} />
          <TextField
            label="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            helperText="At least 8 characters, including uppercase and lowercase letters, a number, and a special character."
          />
          <TextField
            label="Error"
            value="wrong@"
            onChangeText={() => {}}
            error="Incorrect password. Please enter a valid password."
          />
          <TextField
            label="Weight"
            value="72.5"
            onChangeText={() => {}}
            suffix="kg"
            keyboardType="decimal-pad"
          />
          <TextField label="Disabled (not in Figma)" value="example" disabled />
        </Section>

        <Section title="Selectable cards">
          {["Small", "Medium", "Large"].map((size, index) => (
            <SelectableCard
              key={size}
              title={size}
              description={["15–20 cm", "21–25 cm", "26–31 cm"][index]}
              selected={plateSize === size}
              onPress={() => setPlateSize(size)}
            />
          ))}
          <View className="flex-row gap-3">
            {["Small", "Medium", "Large"].map((size) => (
              <SelectableCard
                key={size}
                size="small"
                title={size}
                selected={plateSize === size}
                onPress={() => setPlateSize(size)}
                className="flex-1"
              />
            ))}
          </View>
        </Section>

        <Section title="Page indicator (tap to advance)">
          <StepRow onPress={() => setStep((current) => (current + 1) % 4)}>
            <PageIndicator count={4} index={step} />
          </StepRow>
        </Section>

        <Section title="Drawer items and divider">
          {[
            { label: "Scan food", icon: "scan" as const },
            { label: "Food Diary", icon: "diary" as const },
            { label: "Profile", icon: "profile" as const },
          ].map((item) => (
            <DrawerItem
              key={item.label}
              label={item.label}
              icon={item.icon}
              active={activeMenu === item.label}
              onPress={() => setActiveMenu(item.label)}
            />
          ))}
          <Divider />
        </Section>

        <Section title="Icons">
          <View className="flex-row flex-wrap gap-4">
            {iconNames.map((name) => (
              <View key={name} className="w-16 items-center gap-1">
                <Icon name={name} />
                <AppText variant="tab" tone="contentSecondary" className="text-center">
                  {name}
                </AppText>
              </View>
            ))}
          </View>
        </Section>

        <Section title="States (not designed in Figma yet)">
          <StateBox>
            <LoadingView message="Analysing your meal…" />
          </StateBox>
          <StateBox>
            <EmptyView
              title="Your food diary is empty"
              message="Scan a meal to start tracking."
              actionLabel="Upload photo"
              onAction={() => {}}
            />
          </StateBox>
          <StateBox>
            <ErrorView message="Can't reach the server." onRetry={() => {}} />
          </StateBox>
        </Section>
      </ScrollView>
    </SafeAreaView>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-3">
      <AppText variant="h3" accessibilityRole="header">
        {title}
      </AppText>
      {children}
    </View>
  );
}

function StateBox({ children }: { children: ReactNode }) {
  return (
    <View className="h-64 overflow-hidden rounded-control border border-line">{children}</View>
  );
}

function StepRow({ onPress, children }: { onPress: () => void; children: ReactNode }) {
  return (
    <View className="flex-row items-center gap-4">
      {children}
      <Button label="Next step" variant="ghost" fullWidth={false} onPress={onPress} />
    </View>
  );
}
