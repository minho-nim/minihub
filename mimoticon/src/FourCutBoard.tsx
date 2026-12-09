import { useState } from 'react';
import { Artwork } from './Artwork';
import { comparisonSituations, situations, type Drawing, type Scene, type Situation } from './model';

export function FourCutBoard({ sample, scenes = [], onChoose }: {
  sample: (situation: Situation) => Drawing;
  scenes?: readonly Scene[];
  onChoose?: (situation: Situation) => void;
}) {
  const [hideWords, setHideWords] = useState(false);
  return <div className="four-cut-board">
    <div className="four-cut-tools">
      <p>같은 캐릭터가 네 가지 상황에 어떻게 답하는지 봐요.</p>
      <button type="button" className="btn" aria-pressed={hideWords} onClick={() => setHideWords(value => !value)}>답장 글자 가리기</button>
    </div>
    <div className="four-cut-grid">
      {comparisonSituations.map(({ situation, label }) => {
        const existing = scenes.find(cut => cut.situation === situation);
        const drawing = existing?.drawing ?? sample(situation);
        const prompt = existing?.chatPrompt?.trim() || situations[situation].message;
        return <section key={situation} className="four-cut" aria-label={label}>
          <h3>{label}</h3>
          <div className="chat-example">
            <p>{prompt}</p>
            <div className="chat-sticker"><Artwork drawing={drawing} transparent hideWords={hideWords} /></div>
          </div>
          {onChoose && <button className="btn" type="button" onClick={() => onChoose(situation)}>
            {existing ? '이 컷 편집' : '세트에 이 컷 추가'}
          </button>}
        </section>;
      })}
    </div>
  </div>;
}
