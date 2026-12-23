import { ProjectDot } from "@/components/project/project-color";
import { FieldLegend, FieldSet } from "@/components/ui/field";
import { type ProjectColor, projectColors } from "@/lib/project-rules";

export function ColorField({ defaultValue }: { defaultValue: ProjectColor }) {
  return (
    <FieldSet className="gap-0">
      <FieldLegend variant="label">Color</FieldLegend>
      <div className="flex flex-wrap gap-2">
        {projectColors.map((color) => (
          <label
            key={color}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg border px-2 py-1 text-sm capitalize has-checked:border-foreground has-checked:bg-muted has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
          >
            <input
              type="radio"
              name="color"
              value={color}
              defaultChecked={color === defaultValue}
              className="sr-only"
            />
            <ProjectDot color={color} />
            {color}
          </label>
        ))}
      </div>
    </FieldSet>
  );
}
