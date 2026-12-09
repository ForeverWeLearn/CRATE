import type React from "react";
import { Tooltip } from "./Tooltip";

type BaseButtonProps = {
  active?: boolean;
  disabled?: boolean;
  tooltip?: string;
  tooltipSide?: "top" | "bottom" | "left" | "right";
  className?: string;
  type?: "button" | "submit" | "reset";
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  "aria-label"?: string;
};

type IconOnlyProps = BaseButtonProps & {
  icon: React.ReactNode;
  label?: never;
};

type TextOnlyProps = BaseButtonProps & {
  label: string;
  icon?: never;
};

export type ButtonProps = IconOnlyProps | TextOnlyProps;

export function Button({
  active = false,
  disabled = false,
  tooltip,
  tooltipSide = "bottom",
  className = "",
  type = "button",
  onClick,
  ...rest
}: ButtonProps) {
  const isIcon = "icon" in rest && rest.icon !== undefined;
  const classes = [
    "ui-btn",
    isIcon ? "ui-btn-icon" : "",
    active ? "ui-btn-active" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  const btn = (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      aria-label={rest["aria-label"] ?? (isIcon ? tooltip : rest.label)}
      aria-pressed={active}
      className={classes}
    >
      {isIcon ? rest.icon : rest.label}
    </button>
  );

  if (tooltip) {
    return (
      <Tooltip content={tooltip} side={tooltipSide}>
        {btn}
      </Tooltip>
    );
  }
  return btn;
}
