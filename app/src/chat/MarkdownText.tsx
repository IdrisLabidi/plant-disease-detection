import { Fragment, useMemo } from 'react';
import { Linking, Platform, StyleSheet, View, type TextStyle } from 'react-native';

import { ThemedText as Text, useThemeStyles } from '@/theme';
import { parseMarkdownBlocks, type InlineNode } from './markdown';

type MarkdownTextProps = {
  content: string;
  baseStyle?: TextStyle;
};

export function MarkdownText({ content, baseStyle }: MarkdownTextProps) {
  const blocks = useMemo(() => parseMarkdownBlocks(content), [content]);
  const monoFont = Platform.select({
    ios: 'Menlo',
    android: 'monospace',
    default: 'monospace',
  });

  const styles = useThemeStyles((current) =>
    StyleSheet.create({
      container: {
        gap: 10,
      },
      paragraph: {
        color: current.colors.text,
        fontSize: 15,
        lineHeight: 23,
      },
      h1: {
        color: current.colors.text,
        fontSize: 20,
        lineHeight: 27,
        fontWeight: '800',
        marginTop: 4,
      },
      h2: {
        color: current.colors.text,
        fontSize: 18,
        lineHeight: 25,
        fontWeight: '800',
        marginTop: 4,
      },
      h3: {
        color: current.colors.text,
        fontSize: 16,
        lineHeight: 23,
        fontWeight: '700',
        marginTop: 2,
      },
      bold: {
        fontWeight: '700',
      },
      italic: {
        fontStyle: 'italic',
      },
      boldItalic: {
        fontWeight: '700',
        fontStyle: 'italic',
      },
      strike: {
        textDecorationLine: 'line-through',
      },
      inlineCode: {
        fontFamily: monoFont,
        fontSize: 13,
        backgroundColor: current.colors.surface,
        color: current.colors.primary,
      },
      link: {
        color: current.colors.link,
        textDecorationLine: 'underline',
      },
      list: {
        gap: 6,
      },
      listRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 8,
      },
      listMarker: {
        minWidth: 16,
        color: current.colors.primary,
        fontWeight: '700',
        fontSize: 15,
        lineHeight: 23,
      },
      listText: {
        flex: 1,
        color: current.colors.text,
        fontSize: 15,
        lineHeight: 23,
      },
      blockquote: {
        borderLeftWidth: 3,
        borderLeftColor: current.colors.primary,
        backgroundColor: current.colors.surface,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 8,
      },
      blockquoteText: {
        color: current.colors.mutedText,
        fontSize: 14,
        lineHeight: 21,
      },
      codeBlock: {
        backgroundColor: current.colors.surface,
        borderWidth: 1,
        borderColor: current.colors.subtleBorder,
        borderRadius: 12,
        padding: 12,
        gap: 6,
      },
      codeLang: {
        color: current.colors.mutedText,
        fontSize: 11,
        fontWeight: '700',
        textTransform: 'uppercase',
      },
      codeText: {
        fontFamily: monoFont,
        fontSize: 13,
        lineHeight: 20,
        color: current.colors.text,
      },
      hr: {
        height: 1,
        backgroundColor: current.colors.subtleBorder,
        marginVertical: 4,
      },
      table: {
        borderWidth: 1,
        borderColor: current.colors.subtleBorder,
        borderRadius: 10,
        overflow: 'hidden',
      },
      tableHeaderRow: {
        flexDirection: 'row',
        backgroundColor: current.colors.primarySoft,
        borderBottomWidth: 1,
        borderBottomColor: current.colors.subtleBorder,
      },
      tableRow: {
        flexDirection: 'row',
        backgroundColor: current.colors.surface,
        borderBottomWidth: 1,
        borderBottomColor: current.colors.subtleBorder,
      },
      tableRowLast: {
        borderBottomWidth: 0,
      },
      tableCell: {
        flex: 1,
        paddingHorizontal: 10,
        paddingVertical: 8,
      },
      tableHeaderText: {
        color: current.colors.primary,
        fontSize: 13,
        fontWeight: '700',
      },
      tableCellText: {
        color: current.colors.text,
        fontSize: 13,
        lineHeight: 19,
      },
    }),
  );

  const renderInline = (nodes: InlineNode[], keyPrefix: string): React.ReactNode[] =>
    nodes.map((node, index) => {
      const key = `${keyPrefix}-${index}`;
      switch (node.type) {
        case 'text':
          return <Fragment key={key}>{node.text}</Fragment>;
        case 'bold':
          return (
            <Text key={key} style={styles.bold}>
              {renderInline(node.children, key)}
            </Text>
          );
        case 'italic':
          return (
            <Text key={key} style={styles.italic}>
              {renderInline(node.children, key)}
            </Text>
          );
        case 'boldItalic':
          return (
            <Text key={key} style={styles.boldItalic}>
              {renderInline(node.children, key)}
            </Text>
          );
        case 'strike':
          return (
            <Text key={key} style={styles.strike}>
              {renderInline(node.children, key)}
            </Text>
          );
        case 'code':
          return (
            <Text key={key} style={styles.inlineCode}>
              {` ${node.text} `}
            </Text>
          );
        case 'link':
          return (
            <Text
              key={key}
              accessibilityRole="link"
              onPress={() => void Linking.openURL(node.url)}
              style={styles.link}
            >
              {renderInline(node.label, key)}
            </Text>
          );
      }
    });

  return (
    <View style={styles.container}>
      {blocks.map((block, index) => {
        const key = `block-${index}`;
        switch (block.type) {
          case 'heading': {
            const headingStyle =
              block.level === 1 ? styles.h1 : block.level === 2 ? styles.h2 : styles.h3;
            return (
              <Text key={key} selectable style={[headingStyle, baseStyle]}>
                {renderInline(block.children, key)}
              </Text>
            );
          }
          case 'paragraph':
            return (
              <Text key={key} selectable style={[styles.paragraph, baseStyle]}>
                {renderInline(block.children, key)}
              </Text>
            );
          case 'blockquote':
            return (
              <View key={key} style={styles.blockquote}>
                <Text selectable style={styles.blockquoteText}>
                  {renderInline(block.children, key)}
                </Text>
              </View>
            );
          case 'code':
            return (
              <View key={key} style={styles.codeBlock}>
                {block.language ? <Text style={styles.codeLang}>{block.language}</Text> : null}
                <Text selectable style={styles.codeText}>
                  {block.code}
                </Text>
              </View>
            );
          case 'hr':
            return <View key={key} style={styles.hr} />;
          case 'list':
            return (
              <View key={key} style={styles.list}>
                {block.items.map((item, itemIdx) => {
                  const marker =
                    item.checked === undefined
                      ? item.marker
                      : item.checked
                        ? '☑'
                        : '☐';
                  return (
                    <View
                      key={`${key}-item-${itemIdx}`}
                      style={[styles.listRow, { paddingLeft: item.indent * 16 }]}
                    >
                      <Text style={styles.listMarker}>{marker}</Text>
                      <Text selectable style={[styles.listText, baseStyle]}>
                        {renderInline(item.children, `${key}-item-${itemIdx}`)}
                      </Text>
                    </View>
                  );
                })}
              </View>
            );
          case 'table':
            return (
              <View key={key} style={styles.table}>
                <View style={styles.tableHeaderRow}>
                  {block.headers.map((cell, cellIdx) => (
                    <View key={`${key}-th-${cellIdx}`} style={styles.tableCell}>
                      <Text selectable style={styles.tableHeaderText}>
                        {renderInline(cell, `${key}-th-${cellIdx}`)}
                      </Text>
                    </View>
                  ))}
                </View>
                {block.rows.map((row, rowIdx) => (
                  <View
                    key={`${key}-row-${rowIdx}`}
                    style={[
                      styles.tableRow,
                      rowIdx === block.rows.length - 1 && styles.tableRowLast,
                    ]}
                  >
                    {row.map((cell, cellIdx) => (
                      <View key={`${key}-td-${rowIdx}-${cellIdx}`} style={styles.tableCell}>
                        <Text selectable style={styles.tableCellText}>
                          {renderInline(cell, `${key}-td-${rowIdx}-${cellIdx}`)}
                        </Text>
                      </View>
                    ))}
                  </View>
                ))}
              </View>
            );
        }
      })}
    </View>
  );
}
