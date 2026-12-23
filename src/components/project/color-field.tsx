import { ProjectDot } from "@/components/project/project-color";
import { FieldLegend, FieldSet } from "@/components/ui/field";
import { type ProjectColor, projectColors } from "@/lib/project-rules";

export function ColorField({ defaultValue }: { defaultValue: ProjectColor }) {
  return (
    <FieldSet>
      <FieldLegend>Color</FieldLegend>
      <div className="flex flex-wrap gap-2">
        {projectColors.map((color) => (
          <label
            key={color}
            className="flex cursor-pointer items-center gap-1.5 min-h-control-sm rounded-md border px-2 py-1 text-sm capitalize has-checked:border-foreground has-checked:bg-accent has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-primary"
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
