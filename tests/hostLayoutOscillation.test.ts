import {describe, expect, it} from 'vitest';
import {parseHTML} from 'linkedom';
import {
    createHostLayoutOscillationDetector,
    resolveHostLayoutOscillationScope,
} from '@/src/features/full-page-translation/content/hostLayoutOscillation';

function setup() {
    const {document} = parseHTML('<html><body><aside id="sidebar"><div class="brand"></div><nav><span>9 宮格播放器</span></nav></aside></body></html>');
    const brand = document.querySelector('.brand')!;
    let time = 0;
    const detector = createHostLayoutOscillationDetector(() => time);
    return {document, brand, detector, tick: (ms: number) => { time += ms; }};
}

const STYLE_A = 'height: 59.4933px; --sidebar-logo-scale: 1.29;';
const STYLE_B = 'height: 54.8933px; --sidebar-logo-scale: 1.19;';

describe('host layout oscillation detector', () => {
    it('reports a host style toggling between two values at high frequency', () => {
        const {brand, detector, tick} = setup();
        const results: boolean[] = [];
        for (let index = 0; index < 10; index += 1) {
            tick(50);
            results.push(detector.record(brand, index % 2 ? STYLE_A : STYLE_B));
        }
        expect(results.slice(0, 9).every((value) => !value)).toBe(true);
        expect(results[9]).toBe(true);
    });

    it('ignores animations that write many distinct values', () => {
        const {brand, detector, tick} = setup();
        for (let index = 0; index < 40; index += 1) {
            tick(16);
            expect(detector.record(brand, `transform: translateX(${index}px);`)).toBe(false);
        }
    });

    it('ignores slow toggles spread beyond the window', () => {
        const {brand, detector, tick} = setup();
        for (let index = 0; index < 20; index += 1) {
            tick(400);
            expect(detector.record(brand, index % 2 ? STYLE_A : STYLE_B)).toBe(false);
        }
    });

    it('falls back to the direct parent when no scroll container is found', () => {
        const {document, brand} = setup();
        expect(resolveHostLayoutOscillationScope(brand)).toBe(document.getElementById('sidebar'));
        expect(resolveHostLayoutOscillationScope(document.getElementById('sidebar')!)).toBeNull();
    });
});
