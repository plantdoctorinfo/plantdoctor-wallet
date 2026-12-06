import { testDiagnosisWithImage } from 'backend/plantDiagnosis';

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
        let analyzing = false;

        upload.onChange(async () => {
            if (analyzing || upload.value.length === 0) {
                return;
            }

            analyzing = true;
            result.text = 'Γίνεται διάγνωση από τη φωτογραφία…';

            try {
                await upload.disable();
                const [photo] = await upload.uploadFiles();
                if (!photo?.fileUrl) {
                    throw new Error('Photo upload returned no file URL.');
                }

                result.text = await testDiagnosisWithImage('', photo.fileUrl);
            } catch (error) {
                console.error('Αποτυχία φωτογραφικής διάγνωσης:', error);
                result.text = 'Η φωτογραφία δεν αναλύθηκε. Δοκίμασε ξανά με μια καθαρή φωτογραφία του φυτού.';
            } finally {
                upload.reset();
                await upload.enable();
                analyzing = false;
            }
        });

        upload.customClassList.add('plant-photo-card-picker');
        upload.show();
    });
}
