// Demo file to test error scenarios
function processArray(items) {
    // This will cause an error if items is null/undefined
    return items.length > 0 ? items[0] : null;
}

// Test case that will fail
const result = processArray(null);
console.log(result);