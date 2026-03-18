const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'packages/functions/src/repositories/sampleRepository.js');
let content = fs.readFileSync(filePath, 'utf8');

// Replace standard init
content = content.replace(
  "const firestore = new Firestore();\n/** @type {CollectionReference} */\nconst collection = firestore.collection('samples');",
  `let _firestore = null;
let _collectionRef = null;

function getFirestore() {
  if (!_firestore) _firestore = new Firestore();
  return _firestore;
}

function getCollection() {
  if (!_collectionRef) _collectionRef = getFirestore().collection('samples');
  return _collectionRef;
}`
);

// Replace usages
content = content.replace(/\bcollection\b(\.|\s|,)/g, (match, p1) => {
  // if p1 is '.', it means `collection.doc` -> `getCollection().doc`
  // if p1 is ',' or '\n', it's in a list, like `collection,` -> `collection: getCollection(),`
  if (p1 === '.') return 'getCollection().';
  // Check if it's the specific destructuring cases:
  // `{collection, ...}` -> `{collection: getCollection(), ...}`
  if (p1 === ',') return 'collection: getCollection(),';
  if (p1 === ' ' || p1 === '\n' || p1 === '\r') return 'collection: getCollection()' + p1;
  return 'getCollection()' + p1;
});

// For `firestore` specifically:
content = content.replace(/\bfirestore\./g, 'getFirestore().');
content = content.replace(/\{firestore,/g, '{firestore: getFirestore(),');
content = content.replace(/\(firestore,/g, '(getFirestore(),');

fs.writeFileSync(filePath, content, 'utf8');
console.log('Fixed sampleRepository.js');
