//! Static, single-threaded WebAssembly instance. One entry per form, in preferred form order.
//! Input and output share a fixed-size buffer so the JS view never needs an allocator.
const LIMIT: usize = 4096;
const SPECIES: usize = 1026;

#[derive(Clone, Copy, Default)]
#[repr(C)]
struct Entry {
    species: u32,
    parent: u32,
    section: u32,
    number: u32,
    option: u32,
    regional_leaf: u32,
    position: u32,
}

fn arrange(entries: &mut [Entry], enabled: u32) -> u32 {
    let mut evolves = [false; SPECIES];
    for e in entries.iter() {
        evolves[e.parent as usize] = true;
    }
    let mut order: Vec<usize> = (0..entries.len()).collect();
    order.sort_unstable_by_key(|&i| {
        let e = &entries[i];
        (e.section, e.number, i)
    });
    let mut last_section = 0;
    let mut primary = [0; SPECIES];
    let mut used: u32 = 0;
    for i in order {
        let e = &mut entries[i];
        e.position = 0;
        let id = e.species as usize;
        if evolves[id] && e.regional_leaf == 0 {
            continue;
        }
        // Aliases keep their searchability, but share the first form's slot.
        if primary[id] != 0 && (e.option == 0 || enabled & e.option != e.option) {
            e.position = primary[id];
            continue;
        }
        if last_section != e.section {
            used = used.next_multiple_of(30);
            last_section = e.section;
        }
        used += 1;
        e.position = used;
        if primary[id] == 0 {
            primary[id] = used;
        }
    }
    used
}

static mut INPUT: [Entry; LIMIT] = [Entry {
    species: 0,
    parent: 0,
    section: 0,
    number: 0,
    option: 0,
    regional_leaf: 0,
    position: 0,
}; LIMIT];

#[no_mangle]
pub extern "C" fn buffer() -> *mut u32 {
    (&raw mut INPUT).cast()
}

#[no_mangle]
pub extern "C" fn layout(count: usize, flags: u32) -> u32 {
    assert!(count <= LIMIT);
    // The host writes entries before calling layout and reads only after it returns.
    let rows = unsafe { std::slice::from_raw_parts_mut(buffer().cast::<Entry>(), count) };
    arrange(rows, flags)
}
