import { Delete } from 'lucide-react';

interface NumpadProps {
  onInput: (value: string) => void;
  onClear: () => void;
  onBackspace: () => void;
  onCalculate: () => void;
}

export function Numpad({ onInput, onClear, onBackspace, onCalculate }: NumpadProps) {
  return (
    <div className="numpad" role="group" aria-label="Calculator keypad">
      <button type="button" className="num-btn" onClick={() => onInput('7')}>7</button>
      <button type="button" className="num-btn" onClick={() => onInput('8')}>8</button>
      <button type="button" className="num-btn" onClick={() => onInput('9')}>9</button>
      <button type="button" className="num-btn op" aria-label="Divide" onClick={() => onInput('/')}>÷</button>

      <button type="button" className="num-btn" onClick={() => onInput('4')}>4</button>
      <button type="button" className="num-btn" onClick={() => onInput('5')}>5</button>
      <button type="button" className="num-btn" onClick={() => onInput('6')}>6</button>
      <button type="button" className="num-btn op" aria-label="Multiply" onClick={() => onInput('*')}>×</button>

      <button type="button" className="num-btn" onClick={() => onInput('1')}>1</button>
      <button type="button" className="num-btn" onClick={() => onInput('2')}>2</button>
      <button type="button" className="num-btn" onClick={() => onInput('3')}>3</button>
      <button type="button" className="num-btn op" aria-label="Subtract" onClick={() => onInput('-')}>−</button>

      <button type="button" className="num-btn" onClick={() => onInput('.')}>.</button>
      <button type="button" className="num-btn" onClick={() => onInput('0')}>0</button>
      <button type="button" className="num-btn muted" aria-label="Backspace" onClick={onBackspace}>
        <Delete size={20} />
      </button>
      <button type="button" className="num-btn op" aria-label="Add" onClick={() => onInput('+')}>+</button>

      <button type="button" className="num-btn muted" aria-label="Clear" onClick={onClear}>C</button>
      <button type="button" className="num-btn" onClick={() => onInput('000')}>000</button>
      <button type="button" className="num-btn equals" aria-label="Equals" onClick={onCalculate}>=</button>
    </div>
  );
}
