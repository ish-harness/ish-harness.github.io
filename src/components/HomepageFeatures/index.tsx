import type {ReactNode} from 'react';
import clsx from 'clsx';
import Heading from '@theme/Heading';
import styles from './styles.module.css';

type FeatureItem = {
  title: string;
  Svg?: React.ComponentType<React.ComponentProps<'svg'>>;
  emoji?: string;
  description: ReactNode;
};

const FeatureList: FeatureItem[] = [
  {
    title: 'Keep Working Context Separate',
    emoji: '⚡',
    description: (
      <>
        Conversation history is sent to the model. Shared values and large
        results can stay in runtime storage and be retrieved when a tool needs them.
      </>
    ),
  },
  {
    title: 'One Rust Runtime, Six SDKs',
    emoji: '🚀',
    description: (
      <>
        Python, TypeScript, Rust, Go, C#, and Java use the same runtime for
        agent turns, tool policies, and durable workflow state.
      </>
    ),
  },
  {
    title: 'Connect Existing Tools and Agents',
    emoji: '🌐',
    description: (
      <>
        Integrate through <b>MCP</b>, Agent-to-Agent (A2A), Agent Client Protocol
        (ACP), and AG-UI event streaming.
      </>
    ),
  },
];

function Feature({title, emoji, description}: FeatureItem) {
  return (
    <div className={clsx('col col--4')}>
      <div className="text--center" style={{fontSize: '3.5rem', marginBottom: '1rem'}}>
        {emoji}
      </div>
      <div className="text--center padding-horiz--md">
        <Heading as="h3">{title}</Heading>
        <p>{description}</p>
      </div>
    </div>
  );
}

export default function HomepageFeatures(): ReactNode {
  return (
    <section className={styles.features}>
      <div className="container">
        <div className="row">
          {FeatureList.map((props, idx) => (
            <Feature key={idx} {...props} />
          ))}
        </div>
      </div>
    </section>
  );
}
