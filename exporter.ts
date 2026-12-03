import type { Conversation, SavedDocument } from '../types';

function sanitizeFilename(name: string): string {
  return (
    name
      .replace(/[^a-z0-9\-_\s]/gi, '')
      .trim()
      .replace(/\s+/g, '_')
      .slice(0, 64) || 'jarvis_zero_export'
  );
}

export function triggerFileDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function conversationToMarkdown(conv: Conversation): string {
  const lines: string[] = [
    `# ${conv.title}`,
    ``,
    `Exported from JARVIS ZERO · ${new Date(conv.updatedAt).toLocaleString()}`,
    ``,
    `---`,
    ``,
  ];

  for (const msg of conv.messages) {
    const speaker = msg.role === 'user' ? 'User' : 'JARVIS ZERO';
    const time = new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    lines.push(`### ${speaker} (${time})`);
    lines.push('');
    if (msg.attachments && msg.attachments.length > 0) {
      lines.push(`*Attachments: ${msg.attachments.map((a) => a.name).join(', ')}*`);
      lines.push('');
    }
    lines.push(msg.content || '(No text content)');
    lines.push('');
  }

  return lines.join('\n');
}

export function conversationToPlainText(conv: Conversation): string {
  const lines: string[] = [
    conv.title.toUpperCase(),
    `Exported: ${new Date(conv.updatedAt).toLocaleString()}`,
    '='.repeat(48),
    '',
  ];

  for (const msg of conv.messages) {
    const speaker = msg.role === 'user' ? 'USER' : 'JARVIS ZERO';
    const time = new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    lines.push(`[${speaker} · ${time}]`);
    if (msg.attachments && msg.attachments.length > 0) {
      lines.push(`Attachments: ${msg.attachments.map((a) => a.name).join(', ')}`);
    }
    lines.push(msg.content || '');
    lines.push('');
  }

  return lines.join('\n');
}

export function stripMarkdownForText(md: string): string {
  return md
    .replace(/```[\s\S]*?```/g, (block) => block.replace(/```[a-z]*\n?/gi, '').replace(/```/g, ''))
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)');
}

export function exportAsMarkdown(title: string, content: string): void {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  triggerFileDownload(blob, `${sanitizeFilename(title)}.md`);
}

export function exportAsPlainText(title: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  triggerFileDownload(blob, `${sanitizeFilename(title)}.txt`);
}

export function exportAsPDF(title: string, content: string): void {
  void (async () => {
    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 48;
    const maxWidth = pageWidth - margin * 2;

  let y = margin;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  const titleLines = doc.splitTextToSize(title, maxWidth) as string[];
  for (const line of titleLines) {
    doc.text(line, margin, y);
    y += 22;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(`JARVIS ZERO · ${new Date().toLocaleString()}`, margin, y);
  y += 20;

  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, pageWidth - margin, y);
  y += 20;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);

  const cleanBody = stripMarkdownForText(content);
  const paragraphs = cleanBody.split('\n');

  for (const para of paragraphs) {
    if (!para.trim()) {
      y += 8;
      continue;
    }
    const wrapped = doc.splitTextToSize(para, maxWidth) as string[];
    for (const line of wrapped) {
      if (y > pageHeight - margin) {
        doc.addPage();
        y = margin;
      }
      doc.text(line, margin, y);
      y += 15;
    }
  }

    doc.save(`${sanitizeFilename(title)}.pdf`);
  })();
}

export function exportSavedDocument(docItem: SavedDocument, format: 'markdown' | 'text' | 'pdf'): void {
  if (format === 'markdown') {
    exportAsMarkdown(docItem.title, docItem.content);
  } else if (format === 'text') {
    exportAsPlainText(docItem.title, stripMarkdownForText(docItem.content));
  } else {
    exportAsPDF(docItem.title, docItem.content);
  }
}
