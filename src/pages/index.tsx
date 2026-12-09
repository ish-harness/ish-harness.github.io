import type {ReactNode} from 'react';
import clsx from 'clsx';
import Link from '@docusaurus/Link';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import Layout from '@theme/Layout';
import Head from '@docusaurus/Head';
import HomepageFeatures from '@site/src/components/HomepageFeatures';
import Heading from '@theme/Heading';
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';
import CodeBlock from '@theme/CodeBlock';

import styles from './index.module.css';

const PYTHON_QUICKSTART = `import asyncio
from ish import Agent


async def main() -> None:
    agent = Agent(
        name="assistant",
        model="gpt-4o-mini",
        instructions="Answer clearly and briefly.",
        max_turns=8,
    )
    result = await agent.run("Explain the difference between a list and a tuple.")
    print(result.content)


asyncio.run(main())`;

const TYPESCRIPT_QUICKSTART = `import { Agent } from "ish-harness";

const agent = new Agent();
const result = await agent.run("Explain the difference between a list and a tuple.", {
  name: "assistant",
  model: { provider: "openai_chat", name: "gpt-4o-mini" },
  instructions: "Answer clearly and briefly.",
  max_turns: 8,
});
console.log(result.content);
agent.close();`;

const RUST_QUICKSTART = `use std::{env, io, sync::Arc};
use ish_harness::{Agent, OpenAIModel};

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let model = OpenAIModel::new(
        "gpt-4o-mini".into(),
        "https://api.openai.com/v1".into(),
        env::var("OPENAI_API_KEY")?,
        0.2,
    );
    let agent = Agent::builder(Arc::new(model))
        .name("assistant")
        .instructions("Answer clearly and briefly.")
        .max_turns(8)
        .build()
        .map_err(io::Error::other)?;

    let result = agent
        .run("Explain the difference between a list and a tuple.")
        .await
        .map_err(io::Error::other)?;
    println!("{}", result.content);
    Ok(())
}`;

const GO_QUICKSTART = `package main

import (
	"context"
	"fmt"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func main() {
	client, err := ish.Open("")
	if err != nil {
		panic(err)
	}
	defer client.Close()

	result, err := ish.NewAgent(client).Run(context.Background(), ish.AgentRequest{
		Request: ish.AgentRunRequest{
			AgentName: new("assistant"),
			Model: &ish.AgentRunRequestModel{
				Provider: new(ish.AgentRunRequestModelProviderOpenaiChat),
				Name:     new("gpt-4o-mini"),
			},
			SystemPrompt: new("Answer clearly and briefly."),
			UserPrompt:   new("Explain the difference between a list and a tuple."),
			MaxTurns:     new(int64(8)),
		},
	})
	if err != nil {
		panic(err)
	}
	fmt.Println(result.Content)
}`;

const CSHARP_QUICKSTART = `using Ish.Harness;

using var ish = new IshClient();
var result = ish.Run(new AgentRunRequest
{
    AgentName = "assistant",
    Model = new AgentModel { Provider = "openai_chat", Name = "gpt-4o-mini" },
    SystemPrompt = "Answer clearly and briefly.",
    UserPrompt = "Explain the difference between a list and a tuple.",
    MaxTurns = 8,
});

Console.WriteLine(result.GetProperty("content").GetString());`;

const JAVA_QUICKSTART = `import com.fasterxml.jackson.databind.JsonNode;
import io.github.ishharness.IshClient;

public class Main {
  public static void main(String[] args) {
    try (IshClient ish = IshClient.load()) {
      var request = new IshClient.AgentRequest(
              "gpt-4o-mini",
              "Answer clearly and briefly.",
              "Explain the difference between a list and a tuple.")
          .provider("openai_chat")
          .agentName("assistant")
          .maxTurns(8);

      JsonNode result = ish.runAgent(request);
      System.out.println(result.path("content").asText());
    }
  }
}`;

function HomepageHeader() {
  const {siteConfig} = useDocusaurusContext();
  return (
    <header className={clsx('hero hero--primary', styles.heroBanner)}>
      <div className="container">
        <Heading as="h1" className="hero__title">
          {siteConfig.title}
        </Heading>
        <p className="hero__subtitle">{siteConfig.tagline}</p>
        <div className={styles.buttons}>
          <Link
            className="button button--secondary button--lg"
            to="/docs/getting-started/quickstart">
            Get Started in 2 Minutes 🚀
          </Link>
          <span style={{width: 16}}></span>
          <Link
            className="button button--outline button--secondary button--lg"
            to="/docs/primitives">
            Architecture & Primitives
          </Link>
        </div>
      </div>
    </header>
  );
}

function AboutName() {
  return (
    <section className="padding-vert--md">
      <div className="container">
        <div className="row">
          <div className="col col--8 col--offset-2">
            <Heading as="h2" className="text--center">About the name</Heading>
            <p className="text--center">
              <strong>ISH</strong> (<strong>I</strong>solated <strong>S</strong>tate <strong>H</strong>arness) is an unconstrained,
              protocol-driven execution harness for AI agents and durable workflows.
            </p>
            <p className="text--center">
              The name draws inspiration from the classical Sanskrit root <strong><em>īś</em></strong> (<strong>ईश्</strong>),
              meaning <strong>“to govern, command, or master”</strong> — reflecting sovereign authority and precise execution
              control over LLMs, tools, subagents, and environments without forcing model-driven agents into a fixed workflow.
              Deterministic pipelines are available through the separate durable workflow primitive.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function PolyglotQuickstart() {
  return (
    <section className="padding-vert--xl">
      <div className="container">
        <div className="text--center margin-bottom--lg">
          <Heading as="h2">Quickstart Across Every Language</Heading>
          <p>
            One shared Rust runtime across Python, TypeScript, Rust, Go, C#, and
            Java—choose your language and pick up the exact same execution loop.
          </p>
        </div>
        <div className="row">
          <div className="col col--10 col--offset-1">
            <Tabs groupId="language" queryString>
              <TabItem value="python" label="Python" default>
                <CodeBlock language="python">{PYTHON_QUICKSTART}</CodeBlock>
              </TabItem>
              <TabItem value="typescript" label="TypeScript">
                <CodeBlock language="typescript">{TYPESCRIPT_QUICKSTART}</CodeBlock>
              </TabItem>
              <TabItem value="rust" label="Rust">
                <CodeBlock language="rust">{RUST_QUICKSTART}</CodeBlock>
              </TabItem>
              <TabItem value="go" label="Go">
                <CodeBlock language="go">{GO_QUICKSTART}</CodeBlock>
              </TabItem>
              <TabItem value="csharp" label="C#">
                <CodeBlock language="csharp">{CSHARP_QUICKSTART}</CodeBlock>
              </TabItem>
              <TabItem value="java" label="Java">
                <CodeBlock language="java">{JAVA_QUICKSTART}</CodeBlock>
              </TabItem>
            </Tabs>
            <div className={clsx('margin-top--md', styles.buttons)}>
              <Link
                className="button button--primary button--md"
                to="/docs/getting-started/quickstart">
                Full 6-Language Quickstart
              </Link>
              <span style={{width: 12}}></span>
              <Link
                className="button button--outline button--primary button--md"
                to="/docs/getting-started/sdks">
                SDK Setup & Bindings
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function EcosystemPreview() {
  return (
    <section className={clsx('padding-vert--xl', styles.ecosystem)}>
      <div className="container">
        <div className="text--center margin-bottom--lg">
          <Heading as="h2">ISH Projects and Repositories</Heading>
          <p>Explore the Rust runtime, the coding CLI, six-language examples, and saved benchmark studies.</p>
        </div>
        <div className={styles.ecosystemGrid}>
          <article className={styles.ecosystemCard}>
            <div className={styles.ecosystemCardHeading}>
              <Heading as="h3">ISH Code</Heading>
              <a href="https://github.com/ish-harness/ish-code">View repository</a>
            </div>
            <p>A standalone Rust coding-agent CLI built on the ISH runtime.</p>
          </article>
          <article className={styles.ecosystemCard}>
            <div className={styles.ecosystemCardHeading}>
              <Heading as="h3">ISH Examples</Heading>
              <a href="https://github.com/ish-harness/ish-examples">View repository</a>
            </div>
            <p>Runnable agent and workflow examples for Rust, Python, TypeScript, Go, C#, and Java.</p>
          </article>
          <article className={styles.ecosystemCard}>
            <div className={styles.ecosystemCardHeading}>
              <Heading as="h3">ISH Benchmarks</Heading>
              <a href="https://github.com/ish-harness/ish-benchmarks">View repository</a>
            </div>
            <p>Benchmark suites, methodology, and saved measurements for agent runtimes.</p>
          </article>
          <article className={styles.ecosystemCard}>
            <div className={styles.ecosystemCardHeading}>
              <Heading as="h3">ISH Harness</Heading>
              <a href="https://github.com/ish-harness/ish-harness">View repository</a>
            </div>
            <p>The Rust runtime, native core, and SDKs for six host languages.</p>
          </article>
          <article className={styles.ecosystemCard}>
            <div className={styles.ecosystemCardHeading}>
              <Heading as="h3">ISH Studio</Heading>
              <Link to="/docs/ish-studio">Coming soon</Link>
            </div>
            <p>A web interface for observing and managing the ISH Control Plane.</p>
          </article>
        </div>
      </div>
    </section>
  );
}

export default function Home(): ReactNode {
  const {siteConfig} = useDocusaurusContext();
  return (
    <Layout
      title="Rust AI Agent Runtime and Durable Workflows"
      description="ISH (Isolated State Harness) is a Rust-powered AI agent runtime and durable workflow engine with SDKs for Rust, Python, TypeScript, Go, C#, and Java. Explore documentation, examples, benchmarks, and the ISH Code CLI.">
      <Head>
        <script type="application/ld+json">
          {JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'Organization',
            name: 'ISH (Isolated State Harness)',
            url: 'https://ish-harness.github.io/',
            logo: 'https://ish-harness.github.io/img/ish-logo-social.png',
            sameAs: [
              'https://github.com/ish-harness',
              'https://github.com/ish-harness/ish-harness',
              'https://github.com/ish-harness/ish-code',
            ],
          })}
        </script>
      </Head>
      <HomepageHeader />
      <main>
        <AboutName />
        <HomepageFeatures />
        <EcosystemPreview />
        <PolyglotQuickstart />
      </main>
    </Layout>
  );
}
