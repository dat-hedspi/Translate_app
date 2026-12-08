/** Nhóm radio thật hiển thị dạng các ô chọn liền nhau (C06, dùng lại ở màn họp C07). */
export function Segmented<T extends string>(props: {
  name: string;
  legend: string;
  options: readonly T[];
  value: T;
  onChange: (v: T) => void;
  code?: (v: T) => string;
  label: (v: T) => string;
}) {
  return (
    <fieldset className="seg">
      <legend className="label">{props.legend}</legend>
      <div className="seg-row">
        {props.options.map((o) => (
          <label key={o} className="seg-opt">
            <input
              type="radio"
              name={props.name}
              value={o}
              checked={props.value === o}
              onChange={() => props.onChange(o)}
            />
            {props.code && <span className="code">{props.code(o)}</span>}
            <span>{props.label(o)}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
