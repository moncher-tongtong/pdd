import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { declarations } from './docs-interface.js';
import { type Block, markdown, type Page, pagePath } from './docs-page.js';
import { declaring, openSdk, type Sdk } from './docs-sdk.js';
import { declared, docs } from './docs.js';

const SWIFTUI_CORE = `
import Swift
@available(iOS 13.0, macOS 10.15, tvOS 13.0, watchOS 6.0, *)
@_Concurrency::MainActor @preconcurrency public protocol View {
}
extension SwiftUICore::View {
  @available(iOS 26.0, macOS 26.0, tvOS 26.0, watchOS 26.0, *)
  @available(visionOS, unavailable)
  nonisolated public func glassEffect(_ glass: SwiftUICore::Glass = .regular, in shape: some Shape = DefaultGlassEffectShape()) -> some SwiftUICore::View
  
}
@available(iOS 26.0, macOS 26.0, tvOS 26.0, watchOS 26.0, *)
#if compiler(>=5.3) && $TildeSendable
nonisolated public struct Glass : ~Swift::Sendable {
  public func tint(_ color: SwiftUICore::Color?) -> SwiftUICore::Glass
  public func _tint() -> Swift::Bool
}
#else
nonisolated public struct Glass {
  public func tint(_ color: SwiftUICore::Color?) -> SwiftUICore::Glass
}
#endif
extension SwiftUICore::Glass {
  @inlinable public func interactive(_ isEnabled: Swift::Bool = true) -> SwiftUICore::Glass {
    guard isEnabled else { return self }
    return Glass("}")
  }
  public var isInteractive: Swift::Bool {
    get
    nonmutating set
  }
}
`;

const SWIFTUI = `
import Foundation
import Swift
@_exported import SwiftUICore
@available(iOS, introduced: 13.0, deprecated: 100000.0, message: "Use \`textFieldStyle(.bordered)\` with \`textInputBorderShape(.roundedRectangle)\`")
@available(macOS, introduced: 10.15, deprecated: 100000.0, message: "Use \`textFieldStyle(.bordered)\` with \`textInputBorderShape(.roundedRectangle)\`")
@available(tvOS, unavailable)
extension SwiftUI.TextFieldStyle where Self == SwiftUI.RoundedBorderTextFieldStyle {
  @export(implementation) public static var roundedBorder: SwiftUI.RoundedBorderTextFieldStyle {
    get { .init() }
  }
}
@available(anyAppleOS 27.0, *)
extension SwiftUI.TextFieldStyle where Self == SwiftUI.BorderedTextFieldStyle {
  public static var bordered: SwiftUI.BorderedTextFieldStyle {
    get
  }
}
@available(macOS 12.0, iOS 15.0, *)
extension SwiftUI.PrimitiveButtonStyle where Self == SwiftUI.BorderedButtonStyle {
  public static var bordered: SwiftUI.BorderedButtonStyle {
    get
  }
}
@available(visionOS 1.0, *)
@available(macOS, unavailable)
extension SwiftUI.TextEditorStyle where Self == SwiftUI.RoundedBorderTextEditorStyle {
  public static var roundedBorder: SwiftUI.RoundedBorderTextEditorStyle {
    get
  }
}
`;

function sdkWith(name: string, target: object, files: Record<string, string>): Sdk {
  const path = mkdtempSync(join(tmpdir(), 'pdd-sdk-'));
  const settings = { CanonicalName: `${name}27.2`, Version: '27.2', SupportedTargets: { [name]: target } };
  for (const [file, text] of Object.entries({ ...files, 'SDKSettings.json': JSON.stringify(settings) })) {
    mkdirSync(dirname(join(path, file)), { recursive: true });
    writeFileSync(join(path, file), text);
  }
  return openSdk(path);
}

const macos = (interfaces: Record<string, string>, files: Record<string, string> = {}): Sdk =>
  sdkWith(
    'macosx',
    { LLVMTargetTripleSys: 'macos', LLVMTargetTripleEnvironment: '', PlatformFamilyDisplayName: 'macOS' },
    {
      ...Object.fromEntries(
        Object.entries(interfaces).map(([module, text]) => [
          `System/Library/Frameworks/${module}.framework/Modules/${module}.swiftmodule/arm64e-apple-macos.swiftinterface`,
          text,
        ]),
      ),
      ...files,
    },
  );

describe('이름으로 찾기', () => {
  const sdk = macos({ SwiftUI: SWIFTUI, SwiftUICore: SWIFTUI_CORE });

  it('어느 타입의 것인지, 시그니처, OS 버전, 문서 경로를 적어요', async () => {
    expect(await declared(sdk, 'glassEffect')).toBe(
      `macOS 27.2 SDK

SwiftUI · View
  func glassEffect(_ glass: Glass = .regular, in shape: some Shape = DefaultGlassEffectShape()) -> some View
    macOS 26.0부터 · swiftui/view/glasseffect(_:in:)

설명과 예시는 \`pdd docs '<경로>'\`로 봐요. 경로는 짐작한 것이에요.`,
    );
  });

  it('감싼 extension의 버전을 따르고, 대신 쓸 API가 더 새 OS에만 있으면 알려요', async () => {
    const text = await declared(sdk, 'roundedBorder');
    expect(text).toContain(`SwiftUI · TextFieldStyle
  static var roundedBorder: RoundedBorderTextFieldStyle { get }
    macOS 10.15부터, 앞으로 없어질 예정 · swiftui/textfieldstyle/roundedborder
    대신: Use \`textFieldStyle(.bordered)\` with \`textInputBorderShape(.roundedRectangle)\` (bordered: macOS 27.0부터)`);
    expect(text).toContain('macOS에서는 쓸 수 없어요 · swiftui/texteditorstyle/roundedborder');
  });

  it('소수점 없이 적은 100000도 앞으로 없어질 예정이에요', async () => {
    const text = '@available(macOS, introduced: 10.0, deprecated: 100000)\npublic func activate()';
    expect(await declared(macos({ AppKit: text }), 'activate')).toContain(
      'macOS 10.0부터, 앞으로 없어질 예정',
    );
  });

  it('`타입.이름`이면 그 타입의 것만 찾아요', async () => {
    const text = await declared(sdk, 'PrimitiveButtonStyle.bordered');
    expect(text).toContain('SwiftUI · PrimitiveButtonStyle');
    expect(text).not.toContain('TextFieldStyle');
  });

  it('이름이 같은 것이 없으면 그 글자가 든 것을 찾고, 비공개 선언은 빼요', async () => {
    const text = await declared(sdk, 'Tint');
    expect(text).toContain('func tint(_ color: Color?) -> Glass');
    expect(text).not.toContain('_tint');
    expect(text).toContain('이름이 Tint인 선언은 없어요');
    expect(await declared(sdk, 'glassEf')).toContain('이름이 glassEf인 선언은 없어요');
    expect(await declared(sdk, 'liquid')).toBeUndefined();
  });

  it('많으면 12개만 보이고, 숨긴 것이 어디에 있는지와 좁히는 법을 알려요', async () => {
    const overloads = Array.from({ length: 14 }, (_, index) => `  public func open(a${index}: Swift.Int)`);
    const many = macos({
      Many: ['public struct First {', ...overloads, '}', 'public struct Last {', overloads[0], '}'].join(
        '\n',
      ),
    });
    const text = await declared(many, 'open');
    expect(text?.match(/func open/g)).toHaveLength(12);
    expect(text).toContain('3개를 더 숨겼어요: Many · First, Many · Last');
    expect(text).toContain('`타입.open`');
    expect(await declared(many, 'First.open')).toContain("`'First.open(인자:'`처럼 적으면");
    expect((await declared(many, 'open', '(a13:'))?.match(/func open/g)).toHaveLength(1);
  });

  it('인자를 앞쪽만 적어도 찾고, 그렇게 시작하는 선언이 없으면 알려요', async () => {
    expect(await declared(sdk, 'glassEffect', '(_:)')).not.toContain('시작하는 선언은 없어요');
    expect(await declared(sdk, 'glassEffect', '(style:)')).toContain(
      '인자가 (style: 꼴로 시작하는 선언은 없어요',
    );
  });

  it('다른 SDK에서는 그 OS의 인터페이스와 버전을 봐요', async () => {
    const ios = sdkWith(
      'iphonesimulator',
      {
        LLVMTargetTripleSys: 'ios',
        LLVMTargetTripleEnvironment: 'simulator',
        PlatformFamilyDisplayName: 'iOS',
      },
      {
        'usr/lib/swift/Observation.swiftmodule/arm64-apple-ios-simulator.swiftinterface':
          '@available(macOS 14.0, iOS 17.0, *)\npublic protocol Observable {\n}',
      },
    );
    expect(await declared(ios, 'Observable')).toContain('iOS 17.0부터 · observation/observable');
  });
});

describe('Objective-C 헤더에서 찾기', () => {
  /** 모듈의 이름마다 `swift-synthesize-interface`가 내놓을 글이에요. */
  const SYNTHESIZED = {
    'AppKit.NSButton': `
open class NSButton : AppKit.NSControl {
}
extension NSButton {
    public enum BezelStyle : Swift.UInt, @unchecked Swift.Sendable {
        case glass = 16
    }
}`,
    'AppKit.NSAccessibilityProtocols': `
public protocol NSAccessibilityProtocol : AppKit.NSObjectProtocol {
    func setAccessibilityLabel(_ accessibilityLabel: String?)
}`,
    'AppKit.NSStatusBar': `
extension NSStatusItem {
    public class let variableLength: CoreFoundation.CGFloat
}`,
    'IOKit.pwr_mgt':
      'public func IOPMAssertionRelease(_ AssertionID: IOKit.IOPMAssertionID) -> IOKit.IOReturn',
    Dispatch: 'open class DispatchQueue : Dispatch.DispatchObject, @unchecked Swift.Sendable {\n}',
  };
  const frameworks = 'System/Library/Frameworks';
  const sdk = macos(
    { AppKit: '', CoreFoundation: '', IOKit: '' },
    {
      [`${frameworks}/AppKit.framework/Headers/NSButton.h`]:
        'typedef NS_ENUM(NSUInteger, NSBezelStyle) {\n    NSBezelStyleGlass = 16,\n};\n@interface NSButton : NSControl\n@end',
      [`${frameworks}/AppKit.framework/Headers/NSAccessibilityProtocols.h`]:
        '@property (nullable, copy) NSString *accessibilityLabel;',
      [`${frameworks}/AppKit.framework/Headers/NSStatusBar.h`]:
        'static const CGFloat NSVariableStatusItemLength = -1.0;',
      [`${frameworks}/AppKit.framework/Headers/AppKit.apinotes`]: `
Globals:
- Name: NSVariableStatusItemLength
  SwiftName: NSStatusItem.variableLength
Tags:
- Name: NSBezelStyle
  EnumExtensibility: open
  SwiftName: NSButton.BezelStyle
`,
      [`${frameworks}/IOKit.framework/Headers/pwr_mgt/IOPMLib.h`]:
        'IOReturn IOPMAssertionRelease(IOPMAssertionID AssertionID)\n    AVAILABLE_MAC_OS_X_VERSION_10_5_AND_LATER;',
      'usr/include/dispatch/queue.h': 'DISPATCH_DECL_FACTORY_CLASS_SWIFT(dispatch_queue, DispatchQueue);',
    },
  );

  beforeAll(() => {
    const bin = mkdtempSync(join(tmpdir(), 'pdd-xcrun-'));
    for (const [module, text] of Object.entries(SYNTHESIZED)) writeFileSync(join(bin, module), text);
    writeFileSync(
      join(bin, 'xcrun'),
      `#!/bin/sh\nwhile [ "$1" != -module-name ]; do shift; done\ncat "${bin}/$2"`,
      { mode: 0o755 },
    );
    vi.stubEnv('PATH', `${bin}:${process.env.PATH}`);
  });
  afterAll(() => {
    vi.unstubAllEnvs();
  });

  it.each([
    ['BezelStyle', 'AppKit · NSButton\n  enum BezelStyle'],
    ['NSBezelStyle', 'AppKit · NSButton\n  enum BezelStyle'],
    ['glass', 'AppKit · NSButton.BezelStyle\n  case glass'],
    ['setAccessibilityLabel', 'AppKit · NSAccessibilityProtocol\n  func setAccessibilityLabel'],
    ['NSStatusItem.variableLength', 'AppKit · NSStatusItem\n  class let variableLength: CGFloat'],
    [
      'IOPMAssertionRelease',
      `IOKit.pwr_mgt
  func IOPMAssertionRelease(_ AssertionID: IOPMAssertionID) -> IOReturn
    macOS 모든 버전 · iokit/iopmassertionrelease(_:)`,
    ],
    ['DispatchQueue', 'Dispatch\n  class DispatchQueue : DispatchObject'],
  ])('헤더에 다른 이름으로 적혀 있거나 프레임워크 밖에 있어도 찾아요: %s', async (name, found) => {
    expect(await declared(sdk, name)).toContain(found);
  });
});

describe('인터페이스 읽기', () => {
  const read = (text: string, module: string): string[] =>
    declarations(text, module, ['Swift', 'ObjectiveC', 'AppKit', 'SwiftUICore'], 'macOS').map(
      ({ type, signature, availability, path }) =>
        [type, signature, availability.introduced, path].filter(Boolean).join(' | '),
    );

  it('본문을 건너뛰고, 버전이 없는 extension은 넓힌 타입의 버전을 따라요', () => {
    expect(read(SWIFTUI_CORE, 'SwiftUICore').slice(2)).toEqual([
      'struct Glass : ~Sendable | 26.0 | swiftui/glass',
      'Glass | func tint(_ color: Color?) -> Glass | 26.0 | swiftui/glass/tint(_:)',
      'Glass | func interactive(_ isEnabled: Bool = true) -> Glass | 26.0 | swiftui/glass/interactive(_:)',
      'Glass | var isInteractive: Bool { get set } | 26.0 | swiftui/glass/isinteractive',
    ]);
  });

  it('Objective-C 헤더를 옮긴 것도 읽어요', () => {
    const text = `
open class NSPasteboard : ObjectiveC.NSObject {

    open class var general: AppKit.NSPasteboard { get }

    public /*not inherited*/ init(name: AppKit.NSPasteboard.Name)

    /// Prepares { the pasteboard.
    @available(macOS 10.12, *)
    open func prepareForNewContents(with options: AppKit.NSPasteboard.ContentsOptions = []) -> Swift.Int
}

extension AppKit.NSPasteboard.PasteboardType {

    @available(macOS 10.6, *)
    public static let string: AppKit.NSPasteboard.PasteboardType
}`;
    expect(read(text, 'AppKit')).toEqual([
      'class NSPasteboard : NSObject | appkit/nspasteboard',
      'NSPasteboard | class var general: NSPasteboard { get } | appkit/nspasteboard/general',
      'NSPasteboard | init(name: NSPasteboard.Name) | appkit/nspasteboard/init(name:)',
      'NSPasteboard | func prepareForNewContents(with options: NSPasteboard.ContentsOptions = []) -> Int | 10.12 | appkit/nspasteboard/preparefornewcontents(with:)',
      'NSPasteboard.PasteboardType | static let string: NSPasteboard.PasteboardType | 10.6 | appkit/nspasteboard/pasteboardtype/string',
    ]);
  });

  it('매크로와 다른 모듈의 타입을 넓힌 것을 문서에서 부르는 이름으로 적어요', () => {
    const text = `
@available(macOS 14.0, *)
@attached(accessor) @attached(peer, names: prefixed(\`_\`)) public macro Query<Element>(_ descriptor: SwiftData::FetchDescriptor<Element>, animation: SwiftUICore::Animation) = #externalMacro(module: "SwiftDataMacros", type: "QueryMacro") where Element : SwiftData::PersistentModel
extension SwiftUICore::View {
  nonisolated public func modelContext(_ modelContext: SwiftData::ModelContext) -> some SwiftUICore::View
}`;
    expect(read(text, '_SwiftData_SwiftUI')).toEqual([
      'macro Query<Element>(_ descriptor: FetchDescriptor<Element>, animation: Animation) where Element : PersistentModel | 14.0 | swiftdata/query(_:animation:)',
      'View | func modelContext(_ modelContext: ModelContext) -> some View | swiftui/view/modelcontext(_:)',
    ]);
  });

  it('감싼 특성과 여러 줄에 걸친 매크로를 떼고 읽어요', () => {
    const text = `
@attached(accessor) public macro Entry() = #externalMacro(
    module: "SwiftUIMacros", type: "EntryMacro"
)
final public class Session<Activity> {
  @Combine::Published<Session<Activity>.State> @_projectedValueProperty($state) final public var state: Session<Activity>.State {
    get
  }
}`;
    expect(read(text, 'SwiftUICore')).toEqual([
      'macro Entry() | swiftui/entry()',
      'class Session<Activity> | swiftui/session',
      'Session | var state: Session<Activity>.State { get } | swiftui/session/state',
    ]);
  });

  it.each([
    ['NSPasteboard', '@interface NSPasteboard : NSObject'],
    ['NSPasteboard', '@interface NSPasteboard (Access)'],
    ['beginSheetModal', '- (void)beginSheetModalForWindow:(NSWindow *)window;'],
    ['general', '@property (class, readonly, strong) NSPasteboard *generalPasteboard;'],
    ['CGContext', 'typedef struct CF_BRIDGED_TYPE(id) CGContext *CGContextRef;'],
    ['titled', '    NSWindowStyleMaskTitled = 1 << 0,'],
    ['SecItemAdd', 'OSStatus SecItemAdd(CFDictionaryRef attributes, CFTypeRef *result)'],
    ['kAXButtonRole', '#define kAXButtonRole CFSTR("AXButton")'],
  ])('%s의 선언이 있는 헤더를 알아봐요', (name, header) => {
    expect(declaring([name], false).test(header)).toBe(true);
  });

  it.each([
    '@class NSPasteboard;',
    '@protocol NSPasteboard;',
    '- (void)writeToPasteboard:(NSPasteboard *)pasteboard;',
    '@property (readonly, strong) NSPasteboard *draggingPasteboard;',
    'BOOL NSPerformService(NSString *itemName, NSPasteboard *pasteboard);',
  ])('타입으로 쓰기만 하는 헤더는 열지 않아요: %s', (header) => {
    expect(declaring(['NSPasteboard'], false).test(header)).toBe(false);
  });
});

/** `swiftui/view/glasseffect(_:in:)`의 응답에서 줄인 것이에요. */
const GLASS_EFFECT: Page = {
  identifier: { url: 'doc://com.apple.SwiftUI/documentation/SwiftUI/View/glassEffect(_:in:)' },
  metadata: {
    title: 'glassEffect(_:in:)',
    roleHeading: 'Instance Method',
    modules: [{ name: 'SwiftUI' }],
    platforms: [
      { name: 'iOS', introducedAt: '26.0' },
      { name: 'macOS', introducedAt: '26.0' },
    ],
  },
  abstract: [{ text: 'Applies the Liquid Glass effect to a view.' }],
  primaryContentSections: [
    {
      kind: 'declarations',
      declarations: [
        { tokens: [{ text: 'func' }, { text: ' ' }, { text: 'glassEffect' }, { text: '() -> some View\n' }] },
      ],
    },
    { kind: 'mentions' },
    {
      kind: 'content',
      content: [
        { type: 'heading', level: 2, text: 'Discussion' },
        {
          type: 'unorderedList',
          items: [
            {
              content: [{ type: 'paragraph', inlineContent: [{ text: 'Renders a shape' }, { text: ' ' }] }],
            },
          ],
        },
        {
          type: 'paragraph',
          inlineContent: [
            { text: 'Add this effect to a ' },
            { identifier: 'doc://com.apple.SwiftUI/documentation/SwiftUI/Text' },
            { text: ':' },
          ],
        },
        { type: 'codeListing', syntax: 'swift', code: ['Text("Hello")', '    .glassEffect()'] },
      ],
    },
  ],
  seeAlsoSections: [
    {
      title: 'Styling views with Liquid Glass',
      identifiers: ['doc://com.apple.SwiftUI/documentation/SwiftUI/View/glassEffectID(_:in:)'],
    },
  ],
  references: {
    'doc://com.apple.SwiftUI/documentation/SwiftUI/Text': { title: 'Text', kind: 'symbol' },
  },
};

describe('문서 읽기', () => {
  it('문서를 짧은 Markdown으로 적어요', () => {
    expect(markdown(GLASS_EFFECT)).toBe(`# glassEffect(_:in:)

Instance Method · SwiftUI · iOS 26.0, macOS 26.0

\`\`\`swift
func glassEffect() -> some View
\`\`\`

Applies the Liquid Glass effect to a view.

## Discussion

- Renders a shape

Add this effect to a \`Text\`:

\`\`\`swift
Text("Hello")
    .glassEffect()
\`\`\`

## 관련 항목

Styling views with Liquid Glass
- SwiftUI/View/glassEffectID(_:in:)`);
  });

  it('인자만 다른 선언, 없어질 버전, 아래 항목의 경로를 적어요', () => {
    const text = markdown({
      ...GLASS_EFFECT,
      identifier: { url: 'doc://com.apple.SwiftUI/documentation/SwiftUI/View' },
      metadata: {
        title: 'View',
        platforms: [{ name: 'macOS', introducedAt: '10.15', deprecatedAt: '27.3' }],
      },
      deprecationSummary: [{ type: 'paragraph', inlineContent: [{ text: 'Use ' }, { code: 'bordered' }] }],
      primaryContentSections: [
        {
          kind: 'declarations',
          declarations: [
            {
              tokens: [{ text: 'func one()' }],
              otherDeclarations: {
                declarations: [
                  {
                    identifier: 'doc://com.apple.SwiftUI/documentation/SwiftUI/View/one()-5tmkq',
                    tokens: [{ text: 'func two()' }],
                  },
                ],
              },
            },
          ],
        },
      ],
    });
    expect(text).toContain('macOS 10.15(27.3에서 deprecated)\n\nDeprecated: Use `bordered`');
    expect(text).toContain('func one()\nfunc two()');
    expect(text).toContain(
      'OS 버전은 첫 선언의 것이에요. 나머지의 버전은 여기에 있어요: SwiftUI/View/one()-5tmkq',
    );
    expect(text).toContain('앞에 `SwiftUI/View`를 붙여요');
    expect(text).toContain('- /glassEffectID(_:in:)');
  });

  it('나란히 놓은 글과 인자 설명 속 목록을 남기고, 그림뿐인 탭은 빼요', () => {
    const paragraph = (text: string): Block => ({ type: 'paragraph', inlineContent: [{ text }] });
    const list: Block = { type: 'unorderedList', items: [{ content: [paragraph('The class')] }] };
    const text = markdown({
      ...GLASS_EFFECT,
      primaryContentSections: [
        {
          kind: 'parameters',
          parameters: [
            { name: 'attributes', content: [paragraph('Consists of:'), list] },
            { name: 'result', content: [paragraph('Items')] },
          ],
        },
        {
          kind: 'content',
          content: [
            {
              type: 'row',
              columns: [{ content: [paragraph('Toggle')] }, { content: [paragraph('Slider')] }],
            },
            { type: 'tabNavigator', tabs: [{ title: 'iPadOS', content: [paragraph('')] }] },
          ],
        },
      ],
    });
    expect(text).toContain(
      '- `attributes`: Consists of:\n  - The class\n- `result`: Items\n\nToggle\nSlider',
    );
    expect(text).not.toContain('iPadOS:');
  });

  it('본문이 길면 문단 사이에서 자르고 알려요', () => {
    const paragraph = { type: 'paragraph' as const, inlineContent: [{ text: 'a'.repeat(2500) }] };
    const text = markdown({
      ...GLASS_EFFECT,
      primaryContentSections: [{ kind: 'content', content: [paragraph, paragraph, paragraph] }],
    });
    expect(text.match(/a{2500}/g)).toHaveLength(2);
    expect(text).toContain(
      '길어서 뒤의 2502자를 잘랐어요. 전체는 https://developer.apple.com/documentation/swiftui/view/glasseffect(_:in:).md 에',
    );
  });

  it.each([
    'https://developer.apple.com/documentation/SwiftUI/View/glassEffect(_:in:)?language=swift',
    '/documentation/swiftui/view/glasseffect(_:in:)/',
    'swiftui/view/glasseffect(_:in:)',
  ])('붙여 넣은 주소에서 경로를 꺼내요: %s', (written) => {
    expect(pagePath(written)).toBe('swiftui/view/glasseffect(_:in:)');
  });
});

describe('pdd docs <경로>', () => {
  const index = {
    interfaceLanguages: {
      swift: [
        {
          path: '/documentation/webkit',
          title: 'WebKit',
          children: [
            { path: '/documentation/webkit/webview-swift.class', title: 'WebView' },
            {
              path: '/documentation/webkit/webpage/activatedelementinfo',
              title: 'WebPage.ActivatedElementInfo',
            },
            {
              path: '/documentation/webkit/webpage/init(configuration:)',
              title: 'init(configuration: Configuration)',
            },
            {
              path: '/documentation/webkit/webview-swift.struct',
              title: 'WebView',
              children: [
                {
                  path: '/documentation/webkit/webview-swift.struct/activatedelementinfo',
                  title: 'WebView.ActivatedElementInfo',
                },
                { path: '/documentation/webkit/webview-swift.struct/init(url:)', title: 'init(url: URL?)' },
              ],
            },
          ],
        },
      ],
    },
  };
  const received = vi.fn((url: string) => {
    if (url.endsWith('/index/webkit')) return Promise.resolve(Response.json(index));
    if (/glasseffect|activatedelementinfo/.test(url) && !/webview\//.test(url)) {
      return Promise.resolve(Response.json(GLASS_EFFECT));
    }
    return Promise.resolve(new Response('<html>', { status: 404 }));
  });
  const printed = (): string => vi.mocked(console.log).mock.calls.join('\n');
  const complained = (): string => vi.mocked(console.error).mock.calls.join('\n');

  beforeEach(() => {
    received.mockClear();
    vi.stubGlobal('fetch', received);
    vi.spyOn(console, 'log').mockReturnValue();
    vi.spyOn(console, 'error').mockReturnValue();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('경로만 담아 문서를 받아요', async () => {
    expect(await docs(['swiftui/view/glassEffect(_:in:)'])).toBe(0);
    expect(received.mock.calls).toEqual([
      ['https://developer.apple.com/tutorials/data/documentation/swiftui/view/glasseffect(_%3Ain%3A).json'],
    ]);
    expect(printed()).toContain('# glassEffect(_:in:)');
  });

  it('구분자만 빠진 경로면 이름이 같은 문서가 더 있어도 그 문서를 열어요', async () => {
    expect(await docs(['webkit/webview/activatedelementinfo'])).toBe(0);
    expect(received.mock.lastCall?.[0]).toContain('/webkit/webview-swift.struct/activatedelementinfo.json');
  });

  it('없는 경로면 가까운 경로와 이름으로 찾는 법을 알려 주고 1로 끝나요', async () => {
    expect(await docs(['webkit/webview'])).toBe(1);
    expect(complained()).toContain(
      'webkit/webview-swift.class WebView\n  webkit/webview-swift.struct WebView',
    );
    expect(await docs(['nope/liquid(_:)'])).toBe(1);
    expect(complained()).toContain('pdd docs liquid');
  });

  it.each(['webkit/webview/init(page:)', 'webkit/webview-swift.struct/init(page:)'])(
    '없는 `init`이면 그 타입의 것만 보여 줘요: %s',
    async (path) => {
      expect(await docs([path])).toBe(1);
      expect(complained()).toContain('webkit/webview-swift.struct/init(url:) init(url: URL?)');
      expect(complained()).not.toContain('webkit/webpage/init');
      expect(complained()).toContain('pdd docs webview.init');
    },
  );
});
