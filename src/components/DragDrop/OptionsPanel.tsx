import DraggableOption from "./DraggableOption";

type OptionItem = {
  id: string;
  label: string;
};

type Props = {
  usedLabels: string[];
  options: OptionItem[];
};


export default function OptionsPanel({
  usedLabels,
  options,
}: Props) {
  return (
    <aside className="options-panel">
      <div className="options-title">OPTIONS</div>

      <div className="options-list">
        {options.map((opt) => {
          const isUsed = usedLabels.includes(opt.label);

          return (
            <DraggableOption
              key={opt.id}
              id={opt.label}
              label={opt.label}
              disabled={isUsed}
            />
          );
        })}
      </div>
    </aside>
  );
}