const BLACKBOARD_FALLBACKS: Record<string, string[]> = {
    PhysicalAndSpellInflictionEnhance: ["OriginiumArts"],
    NormalSkillDamageIncrease: ["NormalSkillEfficiency"],
};

export function evaluateSafeMath(expr: string): number {
    let pos = 0;
    const skipWs = () => {
        while (pos < expr.length && expr[pos] === " ") pos++;
    };
    const parseExpr = (): number => {
        let left = parseTerm();
        while (true) {
            skipWs();
            const ch = expr[pos];
            if (ch === "+" || ch === "-") {
                pos++;
                const right = parseTerm();
                left = ch === "+" ? left + right : left - right;
            } else {
                return left;
            }
        }
    };
    const parseTerm = (): number => {
        let left = parseFactor();
        while (true) {
            skipWs();
            const ch = expr[pos];
            if (ch === "*" || ch === "/") {
                pos++;
                const right = parseFactor();
                left = ch === "*" ? left * right : left / right;
            } else {
                return left;
            }
        }
    };
    const parseFactor = (): number => {
        skipWs();
        if (expr[pos] === "+") {
            pos++;
            return parseFactor();
        }
        if (expr[pos] === "-") {
            pos++;
            return -parseFactor();
        }
        if (expr[pos] === "(") {
            pos++;
            const val = parseExpr();
            skipWs();
            if (expr[pos] !== ")") throw new Error("Unclosed parenthesis");
            pos++;
            return val;
        }
        const start = pos;
        let hasDigit = false;
        while (pos < expr.length && ((expr[pos] >= "0" && expr[pos] <= "9") || expr[pos] === ".")) {
            if (expr[pos] >= "0" && expr[pos] <= "9") hasDigit = true;
            pos++;
        }
        if (!hasDigit) throw new Error("Invalid number");
        return Number(expr.slice(start, pos));
    };

    const result = parseExpr();
    skipWs();
    if (pos !== expr.length || !Number.isFinite(result)) {
        throw new Error("Invalid math expression");
    }
    return result;
}

function applyBlackboardFallbacks(bb: Record<string, any>): Record<string, any> {
    const localBb: Record<string, any> = { ...bb };
    for (const [key, fallbacks] of Object.entries(BLACKBOARD_FALLBACKS)) {
        if (localBb[key] !== undefined) continue;
        const found = fallbacks.find((fallbackKey) => localBb[fallbackKey] !== undefined);
        if (found !== undefined) {
            localBb[key] = localBb[found];
        }
    }
    return localBb;
}

function formatBlackboardValue(value: number, format?: string): string | number {
    if (!format) return value;
    if (format.includes("%")) {
        return Number.parseFloat((value * 100).toFixed(4)) + "%";
    }
    if (format === "0") {
        return Math.round(value);
    }
    return Number.parseFloat(Number(value).toFixed(4));
}

export function interpolateBlackboard(
    text: string,
    bb?: Record<string, any> | null,
    options?: { wrapSpan?: boolean }
): string {
    if (!text) return "";
    if (!bb || Object.keys(bb).length === 0) return text;
    const wrapSpan = options?.wrapSpan ?? true;
    const localBb = applyBlackboardFallbacks(bb);
    const bbKeys = Object.keys(bb);

    return text.replace(/\{([^{}]+)\}/g, (match, content) => {
        const [expr, format] = content.split(":");
        let mathStr = expr.replace(/\b(\d+),(\d+)\b/g, (m: string, f: string) => bbKeys[Number(f)] || m);

        for (const key in localBb) {
            const regex = new RegExp(String.raw`\b${key}\b`, "gi");
            mathStr = mathStr.replace(regex, `(${localBb[key]})`);
        }

        if (/[^0-9+\-*/().\s]/.test(mathStr)) return match;

        let result: any = 0;
        try {
            result = evaluateSafeMath(mathStr);
        } catch {
            return match;
        }

        const formatted = formatBlackboardValue(result, format);
        return wrapSpan
            ? `<span class="text-[#38BDF8] font-bold drop-shadow-sm">${formatted}</span>`
            : `${formatted}`;
    });
}
