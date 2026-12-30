import { useParams } from "react-router";

/** The numeric `:id` of the current route. NaN when it isn't a number. */
export function useIdParam(): number {
  const { id } = useParams();
  return Number(id);
}
