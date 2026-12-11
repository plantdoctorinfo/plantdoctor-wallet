import { diagnosePhotoForReview, rediagnosePhotoWithDetails, submitPlantDiagnosisReview } from 'backend/plantDiagnosis';
import { session } from 'wix-storage-frontend';
import wixLocation from 'wix-location-frontend';
import wixWindow from 'wix-window-frontend';

const headingColor = '#1c4a36';
const bodyColor = '#243c30';

$w.onReady(() => {
    if (wixWindow.rendering.env !== 'browser') {
        return;
    }

    const result = $w('#text46');
    const upload = $w('UploadButton').find(element => element.id === 'uploadButton1');
    const detailsForm = $w('HtmlComponent').find(element => element.id === 'diagnosisDetailsForm');
    const titleSize = wixWindow.formFactor === 'Mobile' ? 29 : 38;
    const title = `<h1 style="font-size:${titleSize}px;font-weight:bold;color:${headingColor};line-height:1.2">Αποτέλεσμα διάγνωσης</h1>`;
    let diagnosis;
    let receipt;
    try {
        diagnosis = session.getItem('plantdoctor.photoDiagnosis');
        receipt = JSON.parse(session.getItem('plantdoctor.reviewReceipt') || 'null');
    } catch {
        // The photo picker remains available when session storage cannot be read.
    }

    function renderResult(currentDiagnosis, notice) {
        const content = currentDiagnosis
            ? formatDiagnosis(currentDiagnosis)
            : paragraph('Επίλεξε μια φωτογραφία φυτού για να δεις τη διάγνωση εδώ.');
        const blocks = [title, content];
        if (!upload) {
            const home = escapeHtml(`${wixLocation.baseUrl}/?diagnosis=new`);
            blocks.push(`<p><a href="${home}" target="_self">Νέα φωτογραφία</a></p>`);
        }
        if (notice) {
            blocks.push(paragraph(notice));
        }
        result.html = blocks.join('<p><br></p>');
    }

    renderResult(diagnosis);
    const updateReview = setupAgronomistReview();
    updateReview(diagnosis ? receipt : null);
    let analyzing = false;
    let detailsStatus = {};

    function updateDetails(status = {}) {
        detailsStatus = status;
        detailsForm?.postMessage({
            type: 'details-state',
            available: Boolean(diagnosis && receipt),
            busy: analyzing,
            ...detailsStatus
        });
    }

    if (detailsForm) {
        if (diagnosis && receipt) {
            detailsForm.expand();
        } else {
            detailsForm.collapse();
        }
        detailsForm.onMessage(async ({ data }) => {
            if (data?.type === 'details-ready') {
                updateDetails(detailsStatus);
                return;
            }
            if (data?.type !== 'details-submit' || analyzing || !receipt || !diagnosis ||
                typeof data.description !== 'string' || data.description.length > 600 || !data.description.trim()) {
                updateDetails(detailsStatus);
                return;
            }
            await runDiagnosis(() => rediagnosePhotoWithDetails(receipt, data.description), true);
        });
        updateDetails();
    }

    upload?.onChange(async () => {
        if (analyzing || upload.value.length === 0) {
            return;
        }
        await runDiagnosis(async () => {
            const [photo] = await upload.uploadFiles();
            if (!photo?.fileUrl) {
                throw new Error('Photo upload returned no file URL.');
            }
            return diagnosePhotoForReview(photo.fileUrl);
        }, false);
    });

    async function runDiagnosis(requestDiagnosis, withDetails) {
        analyzing = true;
        const pending = withDetails ? 'Γίνεται επανεξέταση…' : 'Γίνεται διάγνωση από τη φωτογραφία…';
        let formStatus = {};
        try {
            renderResult(diagnosis, pending);
            result.customClassList.add('plant-photo-diagnosis-loading');
            updateDetails({ message: pending });
            await upload?.disable();
            const next = await requestDiagnosis();
            if (typeof next.diagnosis !== 'string' || !next.diagnosis.trim()) {
                throw new Error('Photo diagnosis returned no result.');
            }

            diagnosis = next.diagnosis;
            receipt = next.receipt;
            updateReview(receipt);
            renderResult(diagnosis);
            if (receipt) {
                detailsForm?.expand();
            } else {
                detailsForm?.collapse();
            }
            formStatus = withDetails ? { message: 'Η διάγνωση ενημερώθηκε.' } : { reset: true };
            try {
                session.removeItem('plantdoctor.reviewReceipt');
                session.setItem('plantdoctor.photoDiagnosis', diagnosis);
                if (receipt) {
                    session.setItem('plantdoctor.reviewReceipt', JSON.stringify(receipt));
                }
            } catch {
                // The new result is already available on this page.
            }
            result.scrollTo().catch(() => {});
        } catch (error) {
            console.error('Αποτυχία φωτογραφικής διάγνωσης:', error);
            if (withDetails) {
                formStatus = { message: 'Η επανεξέταση απέτυχε. Δοκίμασε ξανά ή επίλεξε νέα φωτογραφία αν έχει λήξει η συνεδρία.', error: true };
                renderResult(diagnosis);
            } else {
                renderResult(diagnosis, 'Η φωτογραφία δεν αναλύθηκε. Δοκίμασε ξανά με μια καθαρή φωτογραφία του φυτού.');
            }
        } finally {
            result.customClassList.remove('plant-photo-diagnosis-loading');
            if (!withDetails) {
                upload?.reset();
            }
            analyzing = false;
            updateDetails(formStatus);
            await upload?.enable();
        }
    }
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
    let current;

    form.onMessage(async ({ data }) => {
        const review = current;
        if (!review) {
            return;
        }
        if (data?.type === 'review-ready') {
            form.postMessage({ type: 'review-enabled', submitted: review.submitted });
            return;
        }
        if (data?.type !== 'review-submit' || review.submitting || review.submitted) {
            return;
        }

        review.submitting = true;
        try {
            await submitPlantDiagnosisReview(review.receipt, data.contact);
            review.submitted = true;
            if (current === review) {
                form.postMessage({ type: 'review-sent' });
            }
        } catch {
            if (current === review) {
                form.postMessage({ type: 'review-failed' });
            }
        } finally {
            review.submitting = false;
        }
    });

    return receipt => {
        if (!receipt) {
            current = undefined;
            section.collapse();
            return;
        }
        current = { receipt, submitting: false, submitted: false };
        section.expand();
        form.postMessage({ type: 'review-enabled', submitted: false });
    };
}
