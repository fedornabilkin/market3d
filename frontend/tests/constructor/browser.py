"""Browser regression for the local Vite production preview. Uses disposable profiles."""
import json
import os
import struct
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import expect, sync_playwright

SITE = 'http://127.0.0.1:4173'
MODELS = sorted(Path(__file__).with_name('models').glob('*.json'))


def run(browser, width, height, downloads):
    mobile = width < 720
    context = browser.new_context(viewport={'width': width, 'height': height}, has_touch=mobile,
                                  is_mobile=mobile, color_scheme='dark' if mobile else 'light')

    def local_only(route):
        url = route.request.url
        if url.startswith(SITE + '/api/'):
            route.fulfill(status=204)
        elif url.startswith(SITE + '/'):
            route.continue_()
        else:
            route.abort()

    context.route('**/*', local_only)
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text)
            if m.type == 'error' and 'Failed to load resource' not in m.text else None)
    page.set_default_timeout(20000)
    page.goto(SITE + '/constructor', wait_until='domcontentloaded')
    el = page.locator

    def hit(target):
        target.tap() if mobile else target.click()

    def button(title):
        return el(f'button[title="{title}"]')

    def scene():
        if mobile and not el('.scene-switcher').is_visible():
            hit(el('.panel-switch button').first)

    def verify(expected):
        scene()
        expect(el('.ftree-error')).to_have_count(0)
        expect(el('.ftree-label')).to_have_count(len(expected['features']))
        with page.expect_download() as ev:
            hit(button('Сохранить сцену в файл'))
        data = json.loads(ev.value.path().read_text())
        data.pop('metadata', None)  # updatedAt is generated at save time
        assert data == expected, data

    def export(name, fmt, only=False):
        hit(button('Экспорт модели'))
        el('.scene-settings-modal select').select_option(fmt)
        if el('.scene-settings-modal input').is_checked() != only:
            hit(el('.scene-settings-modal input'))
        with page.expect_download(timeout=40000) as ev:
            hit(el('.scene-settings-footer .is-primary'))
        file = downloads / f'{width}-{name}.{fmt}'
        ev.value.save_as(file)
        assert file.stat().st_size > 100 and ev.value.suggested_filename.endswith('.' + fmt)
        expect(el('.scene-settings-modal')).to_be_hidden(timeout=12000)

    try:
        el('.constructor-page canvas').wait_for()
        assert len(MODELS) == 3
        for index, file in enumerate(MODELS):
            if index:
                hit(el('.scene-tab').nth(index))
                expect(el('.scene-tab').nth(index)).to_have_attribute('aria-pressed', 'true')
            with page.expect_file_chooser() as ev:
                hit(button('Загрузить сцену из файла'))
            ev.value.set_files(file)
            expected = json.loads(file.read_text())
            verify(expected)
            for style in ('draft', 'mallow', 'cloud'):
                hit(el('.design-picker button:has(.' + style + ')'))
                expect(el('.app-layout')).to_have_attribute('data-design', style)
                assert page.evaluate('localStorage.getItem("vsqr-design")') == style
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            for fmt in ('stl', 'obj'):
                export(file.stem, fmt)
            print(width, file.stem, 'JSON, designs, STL, OBJ passed', flush=True)
        with page.expect_file_chooser() as ev:
            hit(button('Загрузить сцену из файла'))
        ev.value.set_files({'name': 'bad.json', 'mimeType': 'application/json',
                            'buffer': b'{"version":2,"features":[],"rootIds":["missing"]}'})
        expect(el('.el-message--error')).to_be_visible()
        verify(json.loads(MODELS[-1].read_text()))
        hit(el('.ftree-label[title="Ромб"]'))
        expect(el('.feature-params-form__name input')).to_have_value('Ромб')
        export('selected', 'stl', True)
        el('.feature-params-form__name input').fill('Изменено')
        el('.feature-params-form__name input').press('Tab')
        hit(button('Отменить'))
        verify(json.loads(MODELS[-1].read_text()))
        hit(button('Повторить'))
        expect(el('.ftree-label[title="Изменено"]')).to_have_count(1)
        hit(button('Отменить'))
        hit(button('Очистить сцену'))
        expect(el('.feature-tree-empty')).to_be_visible()
        hit(button('Отменить'))
        verify(json.loads(MODELS[-1].read_text()))
        page.reload(wait_until='domcontentloaded')
        for index, file in enumerate(MODELS):
            if index:
                hit(el('.scene-tab').nth(index))
            verify(json.loads(file.read_text()))
        # Import an off-centre STL. Undo, redo and reload must preserve its
        # centred coordinates and place its underside at Z=0 each time.
        hit(el('.scene-tab').first)
        expect(el('.ftree-label').first).to_have_text('Монтажная пластина')
        hit(button('Очистить сцену'))
        with page.expect_file_chooser() as ev:
            hit(button('Импорт STL'))
        ev.value.set_files(downloads / f'{width}-02-rook.stl')
        scene()
        expect(el('.ftree-label')).to_have_count(2)
        hit(button('Отменить'))
        expect(el('.feature-tree-empty')).to_be_visible()
        hit(button('Повторить'))
        expect(el('.ftree-error')).to_have_count(0)
        for stage in ('redo', 'reload'):
            if stage == 'reload':
                page.reload(wait_until='domcontentloaded')
                expect(el('.ftree-label')).to_have_count(2)
            basename = 'rook-' + stage
            export(basename, 'stl')
            binary = (downloads / f'{width}-{basename}.stl').read_bytes()
            vertices = [v for offset in range(84, len(binary), 50)
                        for v in struct.iter_unpack('<3f', binary[offset + 12:offset + 48])]
            for axis, lo, hi in zip(zip(*vertices), (-18, -18, 0), (18, 18, 48)):
                assert abs(min(axis) - lo) < 0.02 and abs(max(axis) - hi) < 0.02
        assert not errors, errors
        print(width, 'selected STL, rename, undo, redo, clear, reload and three scenes, STL import and coordinates passed', flush=True)
    finally:
        if errors:
            print(errors)
        context.close()


if __name__ == '__main__':
    with sync_playwright() as pw, TemporaryDirectory() as temp:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),
                                     args=['--enable-unsafe-swiftshader'])
        folder = Path(os.getenv('CAD_DOWNLOADS', temp))
        folder.mkdir(parents=True, exist_ok=True)
        for w, h in ((1366, 800), (390, 844)):
            run(browser, w, h, folder)
        browser.close()
