/* 職員帳號種子：只存放 PBKDF2-SHA-256 雜湊（每帳獨立 salt，100000 次迭代）。
 * 登入喺瀏覽器用 Web Crypto 核對。唔存放明文密碼。舊短碼已停用。
 * UI 上只有管理員可見帳號一覽（唔顯示密碼或雜湊）。 */
window.BPE_STAFF_ACCOUNTS = [
    { id: "promoter01", label: "Promoter 01", role: "promoter", salt: "772110072151fe5e45d3031b7ce98b89", passHash: "636fb4b302e33e44b756ca7236738cc81779779f80ceeea6ab111ea7e01ae590", iter: 100000 },
    { id: "promoter02", label: "Promoter 02", role: "promoter", salt: "18ee4422ffc2a6dd33968ee5a3e987cb", passHash: "918bb97ead0796de56f0805d570c066ff02bb88fa6745a2834df562eb0e194ea", iter: 100000 },
    { id: "promoter03", label: "Promoter 03", role: "promoter", salt: "4251d180ffd6ad6edcacdda50b68b67f", passHash: "3b386b7f5e6c141a73c2e23a0e62d8deadda720a8b830198d3ce8e3a51b465c6", iter: 100000 },
    { id: "promoter04", label: "Promoter 04", role: "promoter", salt: "defbe9f9109488809189a7223c8de03c", passHash: "ffaf286f731c4953f7bdc73739c6fa6eb8099f4fea85590c7b461c6e74521f76", iter: 100000 },
    { id: "promoter05", label: "Promoter 05", role: "promoter", salt: "7146341869dda0c2a9b24eb220dc93bf", passHash: "ac1c20e688abbff16a4bcab86843af09a42656fa3f14dabdd4dff9de2837dca8", iter: 100000 },
    { id: "promoter06", label: "Promoter 06", role: "promoter", salt: "4ccf762a6a89a9aece3ba4f5183d0d68", passHash: "550ab725bf91972f99dacfcc5e8a96a3202b5e76386747aa40ab50d090388eb2", iter: 100000 },
    { id: "promoter07", label: "Promoter 07", role: "promoter", salt: "41827610cb41b85b73c64f68d8153851", passHash: "44683efc3e44f41a2cdc467b4967e7cddbcedcb0cbd872f07575df8829cdae1d", iter: 100000 },
    { id: "promoter08", label: "Promoter 08", role: "promoter", salt: "221a8c7b86d1f99f24ce70aa52c55071", passHash: "2a7c302b460dec595bbc876f85ea1a8b1c8ad30976763ee2a2dbf6a18a0a3ee7", iter: 100000 },
    { id: "cashier01", label: "Cashier 01", role: "cashier", salt: "d3642d7c1ff56817fc17cc7a66228cfe", passHash: "a612bd0baab683e762e3553468b97b06d4a3f22cacc570cbd21d5c2834366d5b", iter: 100000 },
    { id: "cashier02", label: "Cashier 02", role: "cashier", salt: "b4646ad621680c2531e9a3b59b3b8ed0", passHash: "7145c335d8d96e58f83b14af0d57193d7b9678d83719d73c83a1e56a915bd1bc", iter: 100000 },
    { id: "cashier03", label: "Cashier 03", role: "cashier", salt: "2c3b783d3d6d30a8ceaa3f32bbc39be8", passHash: "7a07b2f1c5d62142f9a5b80be781c4059b0d59d0ade184564fbd3077288c7864", iter: 100000 },
    { id: "office01", label: "Office 01", role: "office", salt: "381ef520f1cffe3c792257464622205c", passHash: "258f4541dbbddb452f8e97e71427ee4fbcebcd9ab7795bf109bcbe1d4a1694f6", iter: 100000 },
    { id: "office02", label: "Office 02", role: "office", salt: "99a58ed2beb45def6f3c49c0eeaa8737", passHash: "2c8a368a5802b4d75409861dfa2e55ed626c877fe2328635527bacb926d2b4f8", iter: 100000 },
    { id: "office03", label: "Office 03", role: "office", salt: "fc7470ad1dabe6b767f91445f2282f24", passHash: "beaf2a00545f65d3e1933fa0b89cd53ade54fc7783a262b1f23c6b923e8b1fcf", iter: 100000 },
    { id: "office04", label: "Office 04", role: "office", salt: "83b4cc104aa8d2a618593cde11e5ee1e", passHash: "15dc0bee8f3f61a31ebeb4660ceab9475351c89db0a9539ca6fcdc3162868253", iter: 100000 },
    { id: "office05", label: "Office 05", role: "office", salt: "838bddf622c1527f832211e11361e76a", passHash: "d4c4e35efbf2c9b408d0f225d8edf7e02549d445eead3244280f2a3edfec1a64", iter: 100000 },
    { id: "office06", label: "Office 06", role: "office", salt: "fac2df1def736944ec2f1ca61a88d443", passHash: "2a5f0d78cc49cae5d786c52ac584285592e7a5159ce0f68c4a02339d1859a97e", iter: 100000 },
    { id: "office07", label: "Office 07", role: "office", salt: "96b392c05fc67c83f7eeaa7471542d98", passHash: "2662aadd43254bc6ac0d559445d33b30aca3d0adb42a02944b2c930785fb6096", iter: 100000 }
];
