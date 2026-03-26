const m = require('mongoose');
m.connect('mongodb://localhost:27017/tprm_acme-inc').then(async () => {
    const a = await m.connection.db.collection('assessments').find({}).toArray();
    const q = await m.connection.db.collection('questionnaires').find({}).project({ _id: 1, title: 1, type: 1, usageType: 1 }).toArray();

    console.log('=== QUESTIONNAIRES ===');
    q.forEach(x => console.log(x._id.toString(), '|', x.title, '|', x.type, '|', x.usageType));

    console.log('\n=== ASSESSMENTS ===');
    a.forEach(x => {
        console.log('ID:', x._id.toString());
        console.log('  Name:', x.name);
        console.log('  Status:', x.status);
        console.log('  Stage:', x.current_stage);
        console.log('  questionnaireId:', x.questionnaireId?.toString());
        console.log('  inherentQuestionnaireId:', x.inherentQuestionnaireId?.toString());
        console.log('  vendorQuestionnaireId:', x.vendorQuestionnaireId?.toString());
        console.log('  Responses:', x.responses?.length || 0);
        if (x.responses?.length > 0) {
            x.responses.slice(0, 3).forEach(r => console.log('    -', r.questionId, '=', r.answer, '(', r.status, ')'));
        }
        console.log('  InherentRisk:', JSON.stringify(x.inherentRisk));
        console.log('');
    });

    m.disconnect();
});
