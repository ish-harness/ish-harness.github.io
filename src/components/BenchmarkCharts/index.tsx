import React from 'react';
import styles from './styles.module.css';

type BarItem = {
  framework: string;
  value: number;
  label: string;
  isIsh?: boolean;
};

type BarGroup = {
  title: string;
  items: BarItem[];
};

const RESIDUAL_GROUPS: BarGroup[] = [
  {
    title: 'Tool Selection (4-run mean)',
    items: [
      {framework: 'ISh', value: 5.2, label: '5.2 ms', isIsh: true},
      {framework: 'LangChain ReAct', value: 19.8, label: '19.8 ms'},
      {framework: 'DeepAgents', value: 151.0, label: '151.0 ms'},
      {framework: 'Google ADK', value: 313.4, label: '313.4 ms'},
    ],
  },
  {
    title: 'Multi-turn Inventory Action (4-run mean)',
    items: [
      {framework: 'ISh', value: 12.4, label: '12.4 ms', isIsh: true},
      {framework: 'Google ADK', value: 46.0, label: '46.0 ms'},
      {framework: 'LangChain ReAct', value: 51.1, label: '51.1 ms'},
      {framework: 'DeepAgents', value: 95.5, label: '95.5 ms'},
    ],
  },
  {
    title: 'Workflow Engines (4-run mean)',
    items: [
      {framework: 'ISh', value: 8.0, label: '8.0 ms', isIsh: true},
      {framework: 'LangGraph', value: 18.4, label: '18.4 ms'},
      {framework: 'Google ADK', value: 26.4, label: '26.4 ms'},
    ],
  },
];

const TOKEN_GROUPS: BarGroup[] = [
  {
    title: 'LongBench (300 pooled tasks)',
    items: [
      {framework: 'ISh', value: 38343.2, label: '38,343', isIsh: true},
      {framework: 'Google ADK', value: 48716.6, label: '48,717'},
      {framework: 'LangChain ReAct', value: 54163.1, label: '54,163'},
      {framework: 'DeepAgents', value: 72329.2, label: '72,329'},
    ],
  },
  {
    title: 'Source Grounded Skills (4-run mean)',
    items: [
      {framework: 'ISh', value: 4171.5, label: '4,172', isIsh: true},
      {framework: 'LangChain ReAct', value: 5812.2, label: '5,812'},
      {framework: 'Google ADK', value: 7334.8, label: '7,335'},
      {framework: 'DeepAgents', value: 11052.2, label: '11,052'},
    ],
  },
];

function ChartCard({
  title,
  subtitle,
  groups,
}: {
  title: string;
  subtitle: string;
  groups: BarGroup[];
}) {
  return (
    <div className={styles.card}>
      <h3 className={styles.cardTitle}>{title}</h3>
      <p className={styles.cardSubtitle}>{subtitle}</p>
      {groups.map((group) => {
        const max = Math.max(...group.items.map((item) => item.value));
        return (
          <div key={group.title} className={styles.group}>
            <div className={styles.groupLabel}>{group.title}</div>
            {group.items.map((item) => {
              const width = `${Math.max(4, Math.round((item.value / max) * 100))}%`;
              return (
                <div key={item.framework} className={styles.barRow}>
                  <span
                    className={`${styles.frameworkLabel} ${
                      item.isIsh ? styles.frameworkLabelIsh : ''
                    }`}>
                    {item.framework}
                  </span>
                  <div className={styles.track}>
                    <div
                      className={`${styles.fill} ${
                        item.isIsh ? styles.fillIsh : ''
                      }`}
                      style={{width}}
                    />
                  </div>
                  <span
                    className={`${styles.value} ${
                      item.isIsh ? styles.valueIsh : ''
                    }`}>
                    {item.label}
                  </span>
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

export default function BenchmarkCharts(): React.JSX.Element {
  return (
    <div className={styles.grid}>
      <ChartCard
        title="Non-Model Residual Overhead (ms)"
        subtitle="Wall time minus model wait time. Lower is better."
        groups={RESIDUAL_GROUPS}
      />
      <ChartCard
        title="Mean Token Usage"
        subtitle="Total prompt + completion tokens. Lower is better."
        groups={TOKEN_GROUPS}
      />
    </div>
  );
}
