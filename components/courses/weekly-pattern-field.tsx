"use client";

import { Plus, Trash2 } from "lucide-react";
import { useFieldArray, type Control } from "react-hook-form";

import { Button } from "@/components/ui/button";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { WEEKDAYS, WEEKDAY_LABELS } from "@/lib/constants";
import type { CourseFormValues } from "@/lib/schemas/course-schema";

/**
 * The weekly pattern is only a generation template — domain-model §4.4 — so
 * editing it here never touches sessions that already exist.
 */
export function WeeklyPatternField({
  control,
}: {
  control: Control<CourseFormValues>;
}) {
  const { fields, append, remove } = useFieldArray({
    control,
    name: "weeklyPattern",
  });

  return (
    <fieldset className="space-y-3">
      <legend className="text-sm leading-none font-medium">
        Khung giờ trong tuần <span aria-hidden>*</span>
      </legend>

      {fields.map((field, index) => (
        <div key={field.id} className="flex flex-wrap items-end gap-3">
          <FormField
            control={control}
            name={`weeklyPattern.${index}.weekday`}
            render={({ field: weekdayField }) => (
              <FormItem className="w-full sm:w-36">
                <FormLabel>Thứ</FormLabel>
                <Select
                  value={weekdayField.value}
                  onValueChange={weekdayField.onChange}
                >
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {WEEKDAYS.map((weekday) => (
                      <SelectItem key={weekday} value={weekday}>
                        {WEEKDAY_LABELS[weekday]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={control}
            name={`weeklyPattern.${index}.startTime`}
            render={({ field: startField }) => (
              <FormItem className="w-full sm:w-32">
                <FormLabel>Bắt đầu</FormLabel>
                <FormControl>
                  <Input type="time" {...startField} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={control}
            name={`weeklyPattern.${index}.endTime`}
            render={({ field: endField }) => (
              <FormItem className="w-full sm:w-32">
                <FormLabel>Kết thúc</FormLabel>
                <FormControl>
                  <Input type="time" {...endField} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => remove(index)}
            disabled={fields.length <= 1}
            aria-label={`Xóa khung giờ thứ ${index + 1}`}
          >
            <Trash2 aria-hidden />
          </Button>
        </div>
      ))}

      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() =>
          append({ weekday: "mon", startTime: "18:00", endTime: "19:30" })
        }
      >
        <Plus aria-hidden />
        Thêm khung giờ
      </Button>
    </fieldset>
  );
}
