import { testDiagnosis } from 'backend/plantDiagnosis';

$w.onReady(function () {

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