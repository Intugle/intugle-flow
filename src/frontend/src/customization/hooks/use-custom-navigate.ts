import { useCallback } from "react";
import {
  type NavigateFunction,
  type NavigateOptions,
  type To,
  useNavigate,
  useParams,
} from "react-router-dom";
import { ENABLE_CUSTOM_PARAM } from "../feature-flags";

export function useCustomNavigate(): NavigateFunction {
  const domNavigate = useNavigate();

  const { customParam } = useParams();

  return useCallback(
    (to: To | number, options?: NavigateOptions) => {
      if (typeof to === "number") {
        domNavigate(to);
      } else if (typeof to === "string") {
        // Disallow unsafe paths with leading backslashes or protocol-relative prefixes
        if (
          to.startsWith("\\") ||
          to.startsWith("//") ||
          to.startsWith("/\\")
        ) {
          console.warn("Blocked potentially unsafe navigation:", to);
          return;
        }
        domNavigate(
          ENABLE_CUSTOM_PARAM && to[0] === "/" ? `/${customParam}${to}` : to,
          options,
        );
      } else {
        domNavigate(to, options);
      }
    },
    [customParam, domNavigate],
  );
}
