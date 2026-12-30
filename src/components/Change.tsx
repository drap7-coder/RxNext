import { changeDisplay, type ChangeFormat } from "@/lib/format";
import { changeClass } from "@/lib/metric-tone";

type Props = {
  value: number;
  format?: ChangeFormat;
  digits?: number;
  as?: "span" | "b" | "strong" | "em" | "small" | "tspan";
};

/** Show direction once, and announce it in words even when punctuation is muted. */
export function Change({ value, format = "compact", digits, as: Tag = "span" }: Props) {
  const {text, label, precision} = changeDisplay(value, format, digits);
  return (
    <Tag className={"metric-change " + changeClass(value, precision)} role="img" aria-label={label}>
      {text}
    </Tag>
  );
}
