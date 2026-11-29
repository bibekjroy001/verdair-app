import type { InfoCard } from '../../../shared/types.ts';
import { CARD, CARD_TITLE, TEXT_BODY, TEXT_HEADING, TEXT_MUTED, TEXT_STRONG, TEXT_SUBTLE } from '../ui.ts';

function Highlight({ value, unit }: NonNullable<InfoCard['highlight']>) {
  return (
    <p className={`text-2xl font-black ${TEXT_HEADING}`}>
      {value} <span className={`text-xs font-medium ${TEXT_MUTED}`}>{unit}</span>
    </p>
  );
}

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className={`mt-2 space-y-1.5 text-sm ${TEXT_BODY} list-disc pl-4`}>
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

function Card({ card }: { card: InfoCard }) {
  const { title, text, highlight, bullets, footnote } = card;
  // Text under a big number is quieter and sits closer to it.
  const textStyle = highlight ? `${TEXT_BODY} mt-1` : TEXT_STRONG;

  return (
    <section className={CARD}>
      <h3 className={CARD_TITLE}>{title}</h3>
      {highlight && <Highlight {...highlight} />}
      {text && <p className={`text-sm ${textStyle}`}>{text}</p>}
      {bullets && <Bullets items={bullets} />}
      {footnote && <p className={`mt-2 text-xs ${TEXT_SUBTLE}`}>{footnote}</p>}
    </section>
  );
}

/** The "Show details" cards, exactly as the server wrote them. */
export function InfoCards({ cards }: { cards: InfoCard[] }) {
  return (
    <div className="flex flex-col gap-3">
      {cards.map((card) => (
        <Card key={card.title} card={card} />
      ))}
    </div>
  );
}
