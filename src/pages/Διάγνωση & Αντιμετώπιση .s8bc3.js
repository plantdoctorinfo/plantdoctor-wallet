import { testDiagnosis, testDiagnosisWithImage } from 'backend/plantDiagnosis';

$w.onReady(function () {
  $w("#diagnoseButton").onClick(async () => {
    $w("#resultText").text = "Γίνεται διάγνωση...";

    const symptoms = $w("#symptomInput").value;

    try {
      const result = await testDiagnosis(symptoms);

      $w("#resultText").text =
        result + "\n\nΠεριγραφή: " + symptoms;

    } catch (error) {
      console.error(error);
      $w("#resultText").text = "Σφάλμα επικοινωνίας με το AI.";
    }
  });
});
$w.onReady(function () {
  $w("#plantSend").onClick(async () => {
    $w("#plantResult").text = "Γίνεται διάγνωση από εικόνα...";

    let symptoms = $w("#plantInput").value;
    let imageUrl = "";

    try {
      if ($w("#plantUpload").value.length > 0) {
        const uploadedFiles = await $w("#plantUpload").uploadFiles();
        imageUrl = uploadedFiles[0].fileUrl;
        console.log(JSON.stringify(uploadedFiles[0], null, 2));
        console.log("IMAGE URL:", imageUrl);
      }

      const result = await testDiagnosisWithImage(symptoms, imageUrl);
      $w("#plantResult").text = result;

    } catch (error) {
      console.error(error);
      $w("#plantResult").text = "Κάτι πήγε στραβά με τη φωτογραφία.";
    }
  });
});