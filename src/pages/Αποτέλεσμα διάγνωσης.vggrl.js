import { submitPlantDiagnosisReview } from 'backend/plantDiagnosis';
import { session } from 'wix-storage-frontend';
import wixLocation from 'wix-location-frontend';
import wixWindow from 'wix-window-frontend';

const headingColor = '#1c4a36';
const bodyColor = '#243c30';

$w.onReady(() => {
    if (wixWindow.rendering.env !== 'browser') {
        return;
    }

    let diagnosis;
    try {
        diagnosis = session.getItem('plantdoctor.photoDiagnosis');
    } catch {
        // Visitors can still return to the photo picker if storage is unavailable.
    }

    const titleSize = wixWindow.formFactor === 'Mobile' ? 29 : 38;
    const title = `<h1 style="font-size:${titleSize}px;font-weight:bold;color:${headingColor};line-height:1.2">Αποτέλεσμα διάγνωσης</h1>`;
    const content = diagnosis
        ? formatDiagnosis(diagnosis)
        : paragraph('Επίλεξε μια φωτογραφία από την αρχική σελίδα για να δεις τη διάγνωση εδώ.');
    const home = escapeHtml(`${wixLocation.baseUrl}/?diagnosis=new`);
    const retry = `<p style="font-size:17px;line-height:1.7"><a href="${home}" target="_self" style="color:${headingColor};font-weight:bold;text-decoration:underline">Νέα φωτογραφία</a></p>`;
    $w('#text46').html = [title, content, retry].join('<p><br></p>');
    setupAgronomistReview();
});

function formatDiagnosis(diagnosis) {
    const lines = diagnosis.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    const blocks = [];
    let listItems = [];
    let listTag;

    function flushList() {
        if (listItems.length) {
            blocks.push(`<${listTag} style="color:${bodyColor};font-size:17px;line-height:1.65">${listItems.join('')}</${listTag}>`);
            listItems = [];
        }
    }

    const cause = lines.find(line => /^\s*(?:[-*]\s+)?(?:#{1,6}\s+)?(?:\*\*)?Πιθανή αιτία\s*[:：]/iu.test(line));
    if (cause) {
        const value = cause.replace(/^\s*(?:[-*]\s+)?(?:#{1,6}\s+)?(?:\*\*)?Πιθανή αιτία\s*[:：](?:\*\*)?\s*/iu, '').replace(/\*\*$/, '').trim();
        if (value) {
            blocks.push(heading('Πιθανή αιτία'));
            blocks.push(`<p style="font-size:22px;font-weight:bold;color:${headingColor};background-color:#e6efe2;line-height:1.5">${inlineText(value)}</p>`);
        }
    }

    let needsObservationHeading = Boolean(cause);
    for (const line of lines) {
        const list = line.match(/^(\d+[.)]|[-*•])\s+(.+)$/);
        const headingMatch = line.match(/^#{1,6}\s+(.+)$/) || line.match(/^\*\*([^*]+)\*\*\s*:?$/);
        if (line === cause && blocks.length) {
            continue;
        }
        if (list) {
            const tag = /^\d/.test(list[1]) ? 'ol' : 'ul';
            if (tag !== listTag) {
                flushList();
                listTag = tag;
            }
            listItems.push(`<li>${inlineText(list[2])}</li>`);
            continue;
        }

        flushList();
        if (headingMatch) {
            const label = headingMatch[1].replace(/\*\*/g, '').replace(/[:：]\s*$/, '').trim();
            const normalized = label.toLocaleLowerCase('el');
            if (normalized !== 'διάγνωση' || !cause) {
                needsObservationHeading = false;
                blocks.push(heading(/αντιμετώπιση|βήματα/u.test(normalized) ? 'Τι μπορείς να κάνεις' : label));
            }
        } else {
            if (needsObservationHeading) {
                blocks.push(heading('Τι φαίνεται στη φωτογραφία'));
                needsObservationHeading = false;
            }
            blocks.push(paragraph(line));
        }
    }

    flushList();
    return blocks.join('<p><br></p>');
}

function heading(value) {
    return `<h2 style="font-size:22px;font-weight:bold;color:${headingColor};line-height:1.35">${escapeHtml(value)}</h2>`;
}

function paragraph(value) {
    return `<p style="font-size:17px;color:${bodyColor};line-height:1.65">${inlineText(value)}</p>`;
}

function inlineText(value) {
    return escapeHtml(value).replace(/\*\*([^*]+)\*\*/g, '<span style="font-weight:bold">$1</span>');
}

function escapeHtml(value) {
    return value.replace(/[&<>"']/g, character => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[character]);
}

function setupAgronomistReview() {
    const section = $w('#agronomistReviewSection');
    const form = $w('#agronomistReviewForm');
    let receipt;
    try {
        receipt = JSON.parse(session.getItem('plantdoctor.reviewReceipt') || 'null');
    } catch {
        // An older result can still be read without opening the submission form.
    }

    if (!receipt || !$w('#text46').text) {
        section.collapse();
        return;
    }

    let submitting = false;
    let submitted = false;
    form.onMessage(async ({ data }) => {
        if (data?.type === 'review-ready') {
            form.postMessage({ type: 'review-enabled', submitted });
            return;
        }

        if (data?.type !== 'review-submit' || submitting || submitted) {
            return;
        }

        submitting = true;
        try {
            await submitPlantDiagnosisReview(receipt, data.contact);
            submitted = true;
            form.postMessage({ type: 'review-sent' });
        } catch {
            form.postMessage({ type: 'review-failed' });
        } finally {
            submitting = false;
        }
    });

    section.expand();
}
