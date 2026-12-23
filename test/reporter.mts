import { spec, type TestEvent } from "node:test/reporters";
import { setImmediate as next_turn } from "node:timers/promises";
import { styleText } from "node:util";

const format_failure = (name: string, error: Error): string => {
    // node wraps whatever the test threw in an error of its own
    const thrown = error.cause instanceof Error ? error.cause : error;
    const details = (thrown.stack ?? thrown.message).replace(/^/gm, "  ");

    return `${styleText("red", `✖ ${name}`)}\n${details}\n\n`;
};

/**
 * Prints errors as they happen, then node's normal list of results and totals at the end.
 */
export default async function* errors_live(source: AsyncIterable<TestEvent>): AsyncGenerator<string> {
    let results = "";

    const printer = new spec();
    printer.on("data", (text) => {
        results += text;
    });

    const totals: TestEvent[] = [];

    for await (const event of source) {
        if (event.type === "test:diagnostic") {
            totals.push(event);
            continue;
        }

        if (event.type === "test:fail") {
            yield format_failure(event.data.name, event.data.details.error);
        }

        printer.write(event);
    }

    for (const event of totals) {
        printer.write(event);
    }

    // the printer is never ended, because that's when it would print the errors again
    await next_turn();
    yield results;
}
