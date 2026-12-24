// adds a place for messages over the top of the parent, and returns a function to show one
export const create_status_messages = (parent: Node) => {
    const container = document.createElement("div");
    container.style.position = "absolute";
    container.style.top = "0";
    container.style.left = "0";
    container.style.display = "flex";
    container.style.flexDirection = "column";
    container.style.justifyContent = "flex-start";
    container.style.alignItems = "flex-start";
    container.style.gap = "0.5em";
    container.style.pointerEvents = "none";
    container.style.color = "yellow";
    container.style.padding = "1em";
    container.style.fontFamily = "monospace";
    container.style.fontSize = "1em";
    container.style.textShadow = "0 0 5px rgba(0, 0, 0, 0.5)";

    parent.appendChild(container);

    return (message: string): void => {
        const element = document.createElement("span");
        element.textContent = message;
        element.style.transition = "opacity 2s";
        element.style.opacity = "1";

        container.appendChild(element);

        setTimeout(() => {
            element.style.opacity = "0";
            setTimeout(() => element.remove(), 2000);
        }, 500);
    };
};
