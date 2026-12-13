import '../../../../angular/gallery/src/catalogue/inputs.scss';
import { Select, Combobox, Multiselect, TagInput, NumberInput, OtpInput, DatePicker, DateRangePicker, TimePicker, Slider, RangeSlider, Toggle, ToggleGroup } from '@keanui/ui-react';
import { useState } from 'react';

import { examplesFor } from '../../../../angular/gallery/src/catalogue/input-data.ts';

const demo = examplesFor(document.documentElement.lang, 'react');
type Example = typeof demo.groups[number]['items'][number];

function Control({initial, arrival, setArrival}: {initial: Example; arrival: string; setArrival: (time: string) => void}) {
  const [item, set] = useState(initial);
  const props = { ...item.config, disabled: demo.disabled || !!item.config.disabled, label: item.label };
  switch (item.id) {
    case 'select': return <Select {...props} value={item.value} onValueChange={value => set({...item,value})} />;
    case 'combobox': return <Combobox {...props} value={item.value} onValueChange={value => set({...item,value})} />;
    case 'multiselect': return <Multiselect {...props} value={item.value} onValueChange={value => set({...item,value})} />;
    case 'tag-input': return <TagInput {...props} value={item.value} onValueChange={value => set({...item,value})} />;
    case 'number-input': return <NumberInput {...props} value={item.value} onValueChange={value => set({...item,value})} />;
    case 'otp-input': return (
      <div className="code-example">
        <OtpInput {...props} value={item.value} onValueChange={value => set({...item,value})} />
        {item.config.error && <button type="button" className="retry-code" onClick={()=>set({...item, value:'',config:{hint:demo.reset}})}>{demo.retry}</button>}
      </div>
    );
    case 'date-picker': return <DatePicker {...props} value={item.value} onValueChange={value => set({...item,value})} />;
    case 'date-range-picker': return <DateRangePicker {...props} value={item.value} onValueChange={value => set({...item,value})} />;
    case 'time-picker': return <TimePicker {...props} {...(props.hint ? {hint:demo.shift(arrival,item.value)} : {})}
      value={item.value} onValueChange={value => { if (!props.hint) setArrival(value); set({...item,value}); }} />;
    case 'slider': return <Slider {...props} value={item.value} onValueChange={value => set({...item,value})} />;
    case 'range-slider': return <RangeSlider {...props} value={item.value} onValueChange={value => set({...item,value})} />;
    case 'toggle': return <Toggle {...props} value={item.value} onValueChange={value => set({...item,value})} />;
    case 'toggle-group': return <ToggleGroup {...props} value={item.value} onValueChange={value => set({...item,value})} />;
  }
}

export function InputsDemo() {
  const [arrival,setArrival] = useState('08:30');
  return (
    <div className="gallery-inputs">
      {demo.groups.map(group => (
        <section key={group.id} data-family={group.id}>
          {demo.all && <h2><a href={demo.href(group.id)} target="_top">{group.name}</a>
            {group.related && <a href={demo.href(group.related[0])} target="_top">{group.related[1]}</a>}
            <span>{group.note}</span></h2>}
          <div className="input-examples">
            {group.items.map((row,index) => <Control key={index} initial={row} arrival={arrival} setArrival={setArrival} />)}
          </div>
        </section>
      ))}
    </div>
  );
}
