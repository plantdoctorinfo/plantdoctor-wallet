import { diagnosePhotoForReview } from 'backend/plantDiagnosis';
import wixLocation from 'wix-location-frontend';
import { session } from 'wix-storage-frontend';

const photoUploadId = 'cardPhotoUpload';

$w.onReady(function () {

    setupPhotoDiagnosisCard();

    $w("#megaMenu").hide();

    $w("#menu17").onMouseIn(() => {
        $w("#megaMenu").show();
    });

    $w("#megaMenu").onMouseIn(() => {
        $w("#megaMenu").show();
    });

    $w("#megaMenu").onMouseOut(() => {
        $w("#megaMenu").hide();
    });

});

function setupPhotoDiagnosisCard() {
    // The existing links serve as a fallback until the editor elements are available.
    const hasPhotoUpload = $w('UploadButton').some(element => element.id === photoUploadId);
    if (!hasPhotoUpload) {
        return;
    }

    $w('#repeater3').forEachItem(($item, itemData, index) => {
        if (index !== 3) {
            return;
        }

        const upload = $item(`#${photoUploadId}`);
        const result = $item('#text35');
        const originalDescription = result.text;
        if (wixLocation.query.diagnosis === 'new') {
            $item('#text35').scrollTo();
        }
        let analyzing = false;

        upload.onChange(async () => {
            if (analyzing || upload.value.length === 0) {
                return;
            }

            analyzing = true;
            try {
                result.text = 'Γίνεται διάγνωση από τη φωτογραφία…';
                result.customClassList.add('plant-photo-diagnosis-loading');
                await upload.disable();
                const [photo] = await upload.uploadFiles();
                if (!photo?.fileUrl) {
                    throw new Error('Photo upload returned no file URL.');
                }

                const { diagnosis, receipt } = await diagnosePhotoForReview(photo.fileUrl);
                if (typeof diagnosis !== 'string' || !diagnosis.trim()) {
                    throw new Error('Photo diagnosis returned no result.');
                }

                try {
                    session.setItem('plantdoctor.photoDiagnosis', diagnosis);
                    session.removeItem('plantdoctor.reviewReceipt');
                    if (receipt) {
                        session.setItem('plantdoctor.reviewReceipt', JSON.stringify(receipt));
                    }
                    wixLocation.to('/apotelesma-diagnosis');
                    result.text = originalDescription;
                } catch {
                    result.text = diagnosis;
                }
            } catch (error) {
                console.error('Αποτυχία φωτογραφικής διάγνωσης:', error);
                result.text = 'Η φωτογραφία δεν αναλύθηκε. Δοκίμασε ξανά με μια καθαρή φωτογραφία του φυτού.';
            } finally {
                result.customClassList.remove('plant-photo-diagnosis-loading');
                upload.reset();
                await upload.enable();
                analyzing = false;
            }
        });

        upload.customClassList.add('plant-photo-card-picker');
        upload.show();
    });
}
