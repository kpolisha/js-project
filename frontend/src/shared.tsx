const paths: Record<string, string> = {
  cutlery: 'M4 3v6a3 3 0 0 0 6 0V3M7 3v18M19 3c-3 3-4 7-4 11h4m0-11v18',
  user: 'M20 21v-2a7 5 0 0 0-7-5h-2a7 5 0 0 0-7 5v2M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  cart: 'M2 3h3l3 13h12l2-9H6M10 20a1 1 0 1 1-2 0 1 1 0 1 1 2 0m10 0a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
  phone: 'M4 3h4l2 5-2 2c1 3 3 5 6 6l2-2 5 2v4c-9 3-20-9-17-17Z',
  burger: 'M4 10c0-7 16-7 16 0ZM4 14h16m-16 4h16',
  pizza: 'M3 6q9-6 18 0l-9 15Zm2 3q7-4 14 0',
  caesar: 'M3 12h18a9 8 0 0 1-18 0Zm9-1q0-8 7-7-1 7-7 7Zm-2 0Q4 10 4 6q6 0 6 5Z',
  fries: 'M4 10h16l-2 11H6Zm3 0V5m4 5V3m4 7V4m3 6V6',
  lemonade: 'M5 8h14l-2 13H7Zm8 0 2-5h4M6 13h12',
  cheesecake: 'M4 12l9-8 7 8v8H4Zm0 1h16M4 17h16'
};
export function Icon({name}: {name: string}) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}

interface Props {
  name: string;
  value: number;
  onChange: (delta: number) => void;
  min?: number;
  max?: number;
}
export function Quantity({name, value, onChange, min = 0, max = Infinity}: Props) {
  return <span className="stepper">
    <button aria-label={'Убрать порцию — ' + name} disabled={value <= min} onClick={() => onChange(-1)}>−</button>
    <output>{value}</output>
    <button aria-label={'Добавить порцию — ' + name} disabled={value >= max} onClick={() => onChange(1)}>+</button>
  </span>;
}
