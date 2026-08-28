export type AssignableOption = {
  value: string;
  label: string;
  /** True for a suspended record kept only so the current value stays visible. */
  disabled: boolean;
};

/**
 * Option list for a teacher or room picker.
 *
 * business-rules §1: suspended records are not selectable, but the value a
 * record already holds must stay visible — otherwise editing an unrelated
 * field would silently blank the assignment.
 */
export function buildAssignableOptions<T extends { id: string }>(
  active: T[],
  all: T[],
  currentId: string,
  label: (item: T) => string
): AssignableOption[] {
  const options = active.map((item) => ({
    value: item.id,
    label: label(item),
    disabled: false,
  }));

  if (currentId && !active.some((item) => item.id === currentId)) {
    const current = all.find((item) => item.id === currentId);
    if (current) {
      options.unshift({
        value: current.id,
        label: `${label(current)} (Tạm ngừng)`,
        disabled: true,
      });
    }
  }

  return options;
}
